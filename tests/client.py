"""A minimal Minecraft client for offline test servers, protocol 779 (Java 26.4.1)."""
import hashlib
import select
import socket
import struct
import time
import uuid
import zlib
from collections import deque


def offline_uuid(name):
    return uuid.UUID(bytes=hashlib.md5(("OfflinePlayer:" + name).encode()).digest(), version=3)


def varint(value):
    out = bytearray()
    while value >= 128:
        out.append(value & 127 | 128)
        value >>= 7
    out.append(value)
    return bytes(out)


def string(text):
    raw = text.encode()
    return varint(len(raw)) + raw


def read_varint(data, at=0):
    value = 0
    for shift in range(0, 35, 7):
        if at >= len(data):
            return None
        byte = data[at]
        at += 1
        value |= (byte & 127) << shift
        if byte < 128:
            return value, at
    raise ValueError("bad VarInt")


class Nbt:
    """Reads network NBT into plain Python values."""

    def __init__(self, data):
        self.data, self.at = data, 0

    def take(self, n):
        self.at += n
        if self.at > len(self.data):
            raise ValueError("short NBT")
        return self.data[self.at - n:self.at]

    def text(self):
        return self.take(struct.unpack(">H", self.take(2))[0]).decode(errors="replace")

    def read(self, kind=None):
        kind = self.take(1)[0] if kind is None else kind
        if kind == 10:
            out = {}
            while child := self.take(1)[0]:
                key = self.text()
                out[key] = self.read(child)
            return out
        if kind == 9:
            inner, count = struct.unpack(">Bi", self.take(5))
            return [self.read(inner) for _ in range(count)]
        if kind == 8:
            return self.text()
        if kind in (1, 2, 3, 4):
            return int.from_bytes(self.take(1 << (kind - 1)), "big", signed=True)
        if kind in (5, 6):
            return struct.unpack(">f" if kind == 5 else ">d", self.take(4 if kind == 5 else 8))[0]
        if kind in (7, 11, 12):
            size = {7: 1, 11: 4, 12: 8}[kind]
            count = struct.unpack(">i", self.take(4))[0]
            self.take(size * count)
            return None
        raise ValueError(f"NBT type {kind}")


def flatten(component, color=None):
    """(text, color, click event) for each run in a text component."""
    if isinstance(component, str):
        return [(component, color, None)]
    color = component.get("color", color)
    runs = []
    text = component.get("text") or component.get("translate")
    if text:
        runs.append((text, color, component.get("click_event")))
    for child in component.get("extra", []):
        runs += flatten(child, color)
    return runs


class Client:
    def __init__(self, port, name):
        self.name, self.port = name, port
        self.sock = socket.create_connection(("127.0.0.1", port), timeout=5)
        self.sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        self.buffer, self.state, self.compression = bytearray(), "login", -1
        self.spawned = self.chunks = False
        self.messages, self.tree, self.trees = deque(maxlen=200), b"", 0
        self.suggestions, self.info = None, b""

    def close(self):
        self.sock.close()

    def send(self, packet, body=b""):
        data = varint(packet) + body
        if self.compression >= 0:
            data = (varint(len(data)) + zlib.compress(data)) if len(data) >= self.compression else b"\0" + data
        self.sock.sendall(varint(len(data)) + data)

    def join(self):
        self.send(0, varint(779) + string("localhost") + struct.pack(">HB", self.port, 2))
        self.send(0, string(self.name) + offline_uuid(self.name).bytes)
        self.wait(lambda: self.spawned and self.chunks, 30, "join")
        self.send(44)
        self.settle()
        return self

    def receive(self):
        data = self.sock.recv(1 << 16)
        if not data:
            raise ConnectionError("server closed the connection")
        self.buffer += data
        while (head := read_varint(self.buffer)) and len(self.buffer) >= head[0] + head[1]:
            size, at = head
            frame = bytes(self.buffer[at:at + size])
            del self.buffer[:at + size]
            if self.compression >= 0:
                full, at = read_varint(frame)
                frame = zlib.decompress(frame[at:]) if full else frame[at:]
            packet, at = read_varint(frame)
            self.handle(packet, frame[at:])

    def handle(self, packet, body):
        if packet == {"login": 0, "config": 2, "play": 33}[self.state]:
            raise ConnectionError(f"disconnected: {body[:300]!r}")
        if self.state == "login":
            if packet == 1:
                raise RuntimeError("only use this on an offline test server")
            if packet == 3:
                self.compression = read_varint(body)[0]
            elif packet == 2:
                self.send(3)
                self.state = "config"
                self.send(0, string("en_us") + bytes([3, 0, 1, 127, 1, 0, 0, 0]))
        elif self.state == "config":
            if packet == 15:
                self.send(7, varint(1) + string("minecraft") + string("core") + string("26.4.1"))
            elif packet == 3:
                self.send(3)
                self.state = "play"
            elif packet in (4, 5):
                self.send(packet, body)
        elif packet == 74:
            teleport, at = read_varint(body)
            self.spawned = True
            self.send(0, varint(teleport) + body[at:at + 24] + body[at + 48:at + 56])
        elif packet == 12:
            self.chunks = True
            self.send(11, struct.pack(">f", 10.0))
        elif packet in (46, 63):
            self.send(28 if packet == 46 else 45, body)
        elif packet == 125:
            self.messages.append(flatten(Nbt(body).read()))
        elif packet == 17:
            self.tree = body
            self.trees += 1
        elif packet == 72:
            self.info += body
        elif packet == 16:
            at = 0
            fields = []
            for _ in range(4):
                value, at = read_varint(body, at)
                fields.append(value)
            found = []
            for _ in range(fields[3]):
                size, at = read_varint(body, at)
                found.append(body[at:at + size].decode())
                at += size + 1
            self.suggestions = found

    def wait(self, check=None, seconds=5, what=""):
        end = time.monotonic() + seconds
        while not (check and check()):
            left = end - time.monotonic()
            if left <= 0:
                if check:
                    raise AssertionError(f"{self.name} waited for {what}; chat: {self.chat[-6:]}")
                return
            if select.select([self.sock], [], [], min(left, .05))[0]:
                self.receive()

    def settle(self, seconds=.5):
        self.wait(None, seconds)

    @property
    def chat(self):
        return ["".join(text for text, _, _ in runs) for runs in self.messages]

    def run(self, command, expect=None, seconds=5):
        """Runs a command and gives the chat it brought, waiting for `expect` in it."""
        self.messages.clear()
        self.send(7, string(command))
        if expect is None:
            self.settle()
        else:
            unknown = "command.unknown.command"
            self.wait(lambda: any(expect in line or unknown in line for line in self.chat), seconds, f"{expect!r} from /{command[:60]}")
            if not any(expect in line for line in self.chat):
                # Calcite doesn't ask the plugin when a tick's plugin time is nearly used up, and calls
                # the command unknown. That passes, so it's sent once more. A real refusal comes again.
                print(f"  resent after an unknown command: /{command[:60]}", flush=True)
                self.settle(.2)
                self.messages.clear()
                self.send(7, string(command))
                self.wait(lambda: any(expect in line for line in self.chat), seconds, f"{expect!r} from /{command[:60]}")
            self.settle(.1)
        return self.chat

    def complete(self, text):
        self.suggestions = None
        self.send(15, varint(1) + string("/" + text))
        self.wait(lambda: self.suggestions is not None, 5, "suggestions")
        return self.suggestions

    def can(self, command):
        """Whether the server's last command tree has a command."""
        return string(command) in self.tree
