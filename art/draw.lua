-- Draws the icon and the banner. Run from the repository root:
--   aseprite -b --script art/draw.lua
local function hex(s)
  return app.pixelColor.rgba(tonumber(s:sub(1, 2), 16), tonumber(s:sub(3, 4), 16), tonumber(s:sub(5, 6), 16), 255)
end

local function canvas(w, h)
  local spr = Sprite(w, h, ColorMode.RGB)
  local img = Image(w, h, ColorMode.RGB)
  local c = { spr = spr, img = img, w = w, h = h }
  function c.dot(x, y, color)
    if x >= 0 and y >= 0 and x < w and y < h then img:drawPixel(x, y, hex(color)) end
  end
  function c.box(x, y, bw, bh, color)
    for j = y, y + bh - 1 do for i = x, x + bw - 1 do c.dot(i, j, color) end end
  end
  function c.save(name, scale)
    spr:newCel(spr.layers[1], 1, img, Point(0, 0))
    spr:resize(w * scale, h * scale)
    spr:saveCopyAs(name)
    spr:close()
  end
  return c
end

-- A key with a sun for its bow, lit from the top left. Drawn from its bow's middle.
local function key(c, x, y, long)
  local rays = { { 0, -10 }, { 7, -7 }, { 10, 0 }, { 7, 7 }, { 0, 10 }, { -7, 7 }, { -10, 0 }, { -7, -7 } }
  for _, r in ipairs(rays) do c.box(x + r[1] - 1, y + r[2] - 1, 2, 2, "ffe98a") end
  c.box(x - 2, y + 6, 4, long, "e8a920")
  c.box(x - 2, y + 6, 1, long, "ffd84d")
  c.box(x + 1, y + 6, 1, long, "a86a12")
  for _, t in ipairs({ long - 1, long - 6 }) do
    c.box(x + 2, y + t + 3, 4, 3, "e8a920")
    c.box(x + 2, y + t + 5, 4, 1, "a86a12")
  end
  for j = -7, 6 do
    for i = -7, 6 do
      local d = (i + .5) ^ 2 + (j + .5) ^ 2
      if d < 46 and d > 9 then
        c.dot(x + i, y + j, i + j < -5 and "fff3b8" or i + j > 5 and "c98216" or "ffd84d")
      end
    end
  end
end

local icon = canvas(32, 32)
icon.box(1, 0, 30, 32, "0c4954")
icon.box(0, 1, 32, 30, "0c4954")
icon.box(1, 1, 30, 1, "1c7482")
icon.box(1, 30, 30, 1, "07303a")
key(icon, 16, 13, 11)
icon.save("site/icon.png", 16)

local GLYPHS = {
  L = { "11000", "11000", "11000", "11000", "11000", "11000", "11111" },
  u = { "00000", "00000", "11011", "11011", "11011", "11011", "01111" },
  x = { "00000", "00000", "11011", "01110", "00100", "01110", "11011" },
  P = { "11110", "11011", "11011", "11110", "11000", "11000", "11000" },
  e = { "00000", "00000", "01110", "11011", "11111", "11000", "01111" },
  r = { "00000", "00000", "11011", "11100", "11000", "11000", "11000" },
  m = { "00000", "00000", "1111110", "1101011", "1101011", "1101011", "1101011" },
  s = { "00000", "00000", "01111", "11000", "01110", "00011", "11110" },
}

local function write(c, text, x, y, size, color, shade)
  for i = 1, #text do
    local g = GLYPHS[text:sub(i, i)]
    for j, row in ipairs(g) do
      for k = 1, #row do
        if row:sub(k, k) == "1" then
          local px, py = x + (k - 1) * size, y + (j - 1) * size
          c.box(px, py + size, size, 1, shade)
          c.box(px, py, size, size, color)
        end
      end
    end
    x = x + (#g[7] + 1) * size
  end
end

-- The banner: dawn over hills, and a gate whose keyhole lets the light out.
local b = canvas(320, 120)
local sky = { "0c4954", "12606d", "1f7f8c", "3aa3ac", "6fc7c6", "a9e3da", "ffe98a" }
for j = 0, 119 do
  for i = 0, 319 do
    local at = j / 15 + ((i + j) % 2) * .35
    b.dot(i, j, sky[math.min(#sky, math.floor(at) + 1)])
  end
end
for _, s in ipairs({ { 24, 12 }, { 61, 25 }, { 98, 9 }, { 141, 18 }, { 176, 7 }, { 302, 14 }, { 214, 20 } }) do b.box(s[1], s[2], 2, 2, "d9f5ee") end
local function hills(base, tall, wide, off, color, edge)
  for i = 0, 319 do
    local top = math.floor(base - tall * math.sin((i + off) / wide) - tall / 3 * math.sin((i + off) / (wide / 2.7)))
    b.box(i, top, 1, 120 - top, color)
    b.box(i, top, 1, 2, edge)
  end
end
hills(86, 7, 34, 10, "4a9c8b", "6cbf9f")
hills(97, 6, 47, 120, "2c7261", "4a9c70")
-- The gate stands on the right.
b.box(232, 26, 60, 84, "3d4b52")
b.box(236, 22, 52, 4, "3d4b52")
for r = 0, 9 do
  for k = 0, 4 do
    local x = 232 + k * 14 - (r % 2) * 7
    for i = x, x + 12 do for j = 26 + r * 8, 32 + r * 8 do if i >= 232 and i < 292 then b.dot(i, j, (r + k) % 3 == 0 and "6b7d84" or "586a71") end end end
  end
end
b.box(242, 38, 40, 72, "2a1a10")
b.box(244, 40, 36, 70, "8a5a2c")
for k = 0, 3 do b.box(244 + k * 9, 40, 1, 70, "5f3a1a") b.box(245 + k * 9, 40, 1, 70, "a87238") end
b.box(244, 50, 36, 5, "39464c") b.box(244, 94, 36, 5, "39464c")
b.box(244, 50, 36, 1, "7f929a") b.box(244, 94, 36, 1, "7f929a")
b.box(254, 62, 16, 24, "39464c") b.box(255, 63, 14, 22, "586a71")
b.box(259, 67, 6, 6, "fff3b8") b.box(260, 73, 4, 8, "fff3b8")
b.box(258, 69, 1, 2, "ffd84d") b.box(265, 69, 1, 2, "ffd84d")
hills(111, 3, 29, 40, "1c4d3d", "2f7a4d")
-- Light on the grass in front of it.
for j = 0, 9 do for i = -8 - j * 3, 8 + j * 3 do if (i + j) % 2 == 0 then b.dot(262 + i, 110 + j, "e8c95a") end end end
key(b, 40, 44, 26)
write(b, "LuxPerms", 66, 38, 3, "ffffff", "07303a")
b.save("site/banner.png", 4)
