import struct
import zlib
import os

# 1. Create crisp SVG Logo
svg_content = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10B981" />
      <stop offset="100%" stop-color="#047857" />
    </linearGradient>
    <linearGradient id="vGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#E2E8F0" />
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#064E3B" flood-opacity="0.3" />
    </filter>
  </defs>
  
  <!-- Rounded Base Badge -->
  <rect x="32" y="32" width="448" height="448" rx="112" fill="url(#bgGrad)" filter="url(#shadow)" />
  
  <!-- Subtle border highlight -->
  <rect x="32" y="32" width="448" height="448" rx="112" fill="none" stroke="#34D399" stroke-width="6" stroke-opacity="0.4" />
  
  <!-- WhatsApp / Chat Bubble shape -->
  <path d="M 256 112 C 167.6 112 96 179.2 96 262 C 96 291.6 105.4 319.2 121.8 342.2 L 104 400 L 165.2 384 C 192.4 398.8 223.2 407.4 256 407.4 C 344.4 407.4 416 340.2 416 257.4 C 416 174.6 344.4 112 256 112 Z" fill="#FFFFFF" fill-opacity="0.18" />
  
  <!-- Dynamic V Monogram + Chat Tail Icon -->
  <path d="M 176 180 L 232 312 C 238 326 246 334 256 334 C 266 334 274 326 280 312 L 336 180 C 342 166 336 156 320 156 L 292 156 C 282 156 276 162 272 172 L 256 218 L 240 172 C 236 162 230 156 220 156 L 192 156 C 176 156 170 166 176 180 Z" fill="url(#vGrad)" />
  
  <!-- Vibrant Accent Dot / Meta Spark -->
  <circle cx="256" cy="368" r="14" fill="#34D399" stroke="#FFFFFF" stroke-width="4" />
</svg>"""

def create_png(width, height):
    # Generates a clean RGBA PNG with rounded emerald icon & V monogram
    raw_rows = []
    
    # Emerald green colors: #10B981 -> (16, 185, 129), #047857 -> (4, 120, 87)
    for y in range(height):
        row = [0] # filter type None
        ny = y / (height - 1) if height > 1 else 0
        for x in range(width):
            nx = x / (width - 1) if width > 1 else 0
            
            # Rounded box distance from center
            cx, cy = abs(nx - 0.5) * 2, abs(ny - 0.5) * 2
            # Superellipse / rounded rect approximation
            r = (cx**4 + cy**4)**0.25
            
            if r > 0.95:
                # Transparent outside rounded badge
                row.extend([0, 0, 0, 0])
            else:
                # Gradient background
                t = (nx + ny) * 0.5
                bg_r = int(16 * (1 - t) + 4 * t)
                bg_g = int(185 * (1 - t) + 120 * t)
                bg_b = int(129 * (1 - t) + 87 * t)
                
                # Check if inside 'V' monogram
                # V shape coordinates:
                vx = nx - 0.5
                vy = (ny - 0.3) / 0.45
                
                is_v = False
                if 0.0 <= vy <= 1.0:
                    left_center = -0.3 + 0.3 * vy
                    right_center = 0.3 - 0.3 * vy
                    thick = 0.09
                    if (abs(vx - left_center) < thick) or (abs(vx - right_center) < thick):
                        is_v = True
                
                # Check dot
                dot_dist = ((nx - 0.5)**2 + (ny - 0.82)**2)**0.5
                is_dot = dot_dist < 0.06
                
                if is_v or is_dot:
                    row.extend([255, 255, 255, 255])
                else:
                    # Antialiasing near edge
                    alpha = 255
                    if r > 0.88:
                        alpha = int(255 * (0.95 - r) / 0.07)
                    row.extend([bg_r, bg_g, bg_b, max(0, min(255, alpha))])
                    
        raw_rows.append(bytes(row))
        
    raw_data = b"".join(raw_rows)
    compressed = zlib.compress(raw_data, 9)
    
    png = b"\x89PNG\r\n\x1a\n"
    # IHDR
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    ihdr_crc = zlib.crc32(b"IHDR" + ihdr_data)
    png += struct.pack(">I", 13) + b"IHDR" + ihdr_data + struct.pack(">I", ihdr_crc)
    
    # IDAT
    idat_crc = zlib.crc32(b"IDAT" + compressed)
    png += struct.pack(">I", len(compressed)) + b"IDAT" + compressed + struct.pack(">I", idat_crc)
    
    # IEND
    iend_crc = zlib.crc32(b"IEND")
    png += struct.pack(">I", 0) + b"IEND" + struct.pack(">I", iend_crc)
    return png

# Create ICO file from PNGs (16x16, 32x32, 48x48)
png_16 = create_png(16, 16)
png_32 = create_png(32, 32)
png_48 = create_png(48, 48)

images = [
    (16, 16, png_16),
    (32, 32, png_32),
    (48, 48, png_48)
]

# ICO Header: 2 bytes reserved (0), 2 bytes type (1 for ico), 2 bytes count (3)
ico_data = struct.pack("<HHH", 0, 1, len(images))

offset = 6 + len(images) * 16
for w, h, data in images:
    # Directory entry: width, height, color_count, reserved, planes, bpp, size, offset
    ico_data += struct.pack("<BBBBHHII", w if w < 256 else 0, h if h < 256 else 0, 0, 0, 1, 32, len(data), offset)
    offset += len(data)

for w, h, data in images:
    ico_data += data

root = os.path.dirname(os.path.abspath(__file__))
public_dir = os.path.join(root, "public")
frontend_public = os.path.join(root, "frontend", "public")
frontend_dist = os.path.join(root, "frontend", "dist")

os.makedirs(public_dir, exist_ok=True)
os.makedirs(frontend_public, exist_ok=True)
if os.path.exists(frontend_dist):
    os.makedirs(frontend_dist, exist_ok=True)

targets = [
    root,
    public_dir,
    frontend_public,
    frontend_dist
]

for t in targets:
    if os.path.exists(t):
        with open(os.path.join(t, "favicon.ico"), "wb") as f:
            f.write(ico_data)
        with open(os.path.join(t, "favicon.svg"), "w", encoding="utf-8") as f:
            f.write(svg_content)
        with open(os.path.join(t, "favicon.png"), "wb") as f:
            f.write(png_32)
        with open(os.path.join(t, "logo.svg"), "w", encoding="utf-8") as f:
            f.write(svg_content)
        print(f"Written favicon assets to: {t}")

print("Favicon generation finished successfully!")
