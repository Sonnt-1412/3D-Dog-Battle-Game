from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Circle, Arc
from matplotlib.font_manager import FontProperties

FONT = FontProperties(fname='C:/Windows/Fonts/arial.ttf')
BOLD = FontProperties(fname='C:/Windows/Fonts/arialbd.ttf')
INK, GREY, PAPER, THIN = '#283036', '#eef0ed', '#fcfcf8', '#a8aeab'
fig, ax = plt.subplots(figsize=(13, 13), dpi=160)
fig.patch.set_facecolor(PAPER)
ax.set_facecolor(PAPER)
ax.set_xlim(-7, 104)
ax.set_ylim(-13, 108)
ax.set_aspect('equal')
ax.axis('off')

def text(x, y, label, size=12, bold=False, rotation=0, color=INK):
    ax.text(x, y, label, fontproperties=BOLD if bold else FONT, fontsize=size,
            ha='center', va='center', color=color, rotation=rotation, linespacing=1.5)

def line(points, width=1.2, color=INK, style='-'):
    ax.plot([p[0] for p in points], [p[1] for p in points], lw=width,
            color=color, linestyle=style, solid_capstyle='butt')

def block(x, y, w, h, label=''):
    ax.add_patch(Rectangle((x, y), w, h, fc=GREY, ec=INK, lw=1.7))
    ax.add_patch(Rectangle((x+.5, y+.5), w-1, h-1, fill=False, ec=INK, lw=.5))
    text(x+w/2, y+h/2, label, 11, True)

def door(x, y, width=3):
    line([(x, y), (x+width, y)], 3.5, PAPER)
    line([(x, y), (x, y+width)], .8)
    ax.add_patch(Arc((x, y), 2*width, 2*width, theta1=0, theta2=90, lw=.6, color=THIN))

def tree(x, y):
    ax.add_patch(Circle((x, y), 2, fc='#e8ede5', ec=INK, lw=.7))
    ax.add_patch(Circle((x, y), .3, fc=INK, ec='none'))
    line([(x-1.2, y), (x+1.2, y)], .4, THIN)
    line([(x, y-1.2), (x, y+1.2)], .4, THIN)

text(48, 103, 'CHỢ SÀI GÒN', 23, True)
text(48, 98, 'MẶT BẰNG Ý TƯỞNG', 11, color='#626c70')
line([(0, 10), (0, 91), (96, 91), (96, 10)], 1.1, THIN)
line([(0, 10), (41, 10)], 1.1, THIN)
line([(59, 10), (96, 10)], 1.1, THIN)
ax.add_patch(Rectangle((-3, -1), 102, 9, fc='#eceeeb', ec='none'))
line([(-3, 8), (99, 8)])
line([(-3, -1), (99, -1)])
line([(-3, 3.5), (36, 3.5)], .7, THIN, '--')
line([(62, 3.5), (99, 3.5)], .7, THIN, '--')
text(49, 3.5, 'ĐƯỜNG PHỐ', 13, True)
for y in [26, 39, 52]:
    block(3, y, 13, 11)
    line([(16, y+3), (16, y+7)], 3, PAPER)
text(9.5, 43, 'NHÀ\nDÂN', 12, True)
text(20, 44, 'HẺM DÂN CƯ', 10, rotation=90, color='#626c70')
block(3, 73, 13, 13, 'CHỖ\nTRÚ')
door(8, 73)
block(26, 77, 22, 11, 'KHO HÀNG')
door(35, 77, 4)
ax.add_patch(Rectangle((59, 77), 21, 11, fill=False, ec=INK, lw=1, linestyle='--'))
text(69.5, 83, 'BÃI GIAO HÀNG', 10, True)
for x in [84, 87.5, 91]:
    ax.add_patch(Rectangle((x, 80), 2.5, 3.5, fc=GREY, ec=INK, lw=.7))
text(87, 87, 'GOM RÁC', 9, True)
text(53, 72, 'LỐI ĐI SAU CHỢ', 10, color='#626c70')
ax.add_patch(Rectangle((26, 28), 54, 40, fc='none', ec=INK, lw=2))
for y in [28, 68]:
    line([(48, y), (58, y)], 4, PAPER)
for x in [26, 80]:
    line([(x, 43), (x, 49)], 4, PAPER)
text(39, 63, 'HÀNG RAU', 12, True)
text(67, 63, 'THỊT · CÁ', 12, True)
for x in [29, 36, 61, 68]:
    for y in [32, 38, 51, 57]:
        ax.add_patch(Rectangle((x, y), 5, 4, fc=GREY, ec=INK, lw=.8))
        line([(x+.5, y+3.3), (x+4.5, y+3.3)], .4, THIN)
text(53, 46, 'LỐI ĐI CHÍNH', 10, rotation=90, color='#626c70')
block(26, 13, 16, 9, 'QUÁN ĂN')
door(33, 22)
block(64, 13, 16, 9, 'QUÁN ĂN')
door(70, 22)
text(53, 22, 'SÂN CHỢ', 10, True)
ax.annotate('', xy=(53, 17), xytext=(53, 10.5), arrowprops=dict(arrowstyle='->', lw=1.1, color=INK))
text(86, 55, 'HẺM SAU', 10, rotation=90, color='#626c70')
ax.add_patch(Rectangle((86, 27), 6, 6, fc='#e7eeee', ec=INK, lw=.9))
ax.add_patch(Circle((89, 30), 1.2, fill=False, ec=INK, lw=.9))
text(88, 23, 'ĐIỂM NƯỚC', 9, True)
for x, y in [(7, 17), (13, 17), (87, 68), (91, 72)]:
    tree(x, y)
ax.annotate('', xy=(99, 88), xytext=(99, 81), arrowprops=dict(arrowstyle='-|>', lw=1, color=INK))
text(99, 90, 'B', 10, True)
line([(0, -5), (96, -5)], .7, THIN)
text(48, -8, 'Bố cục sơ bộ cho game · Chưa chốt kích thước', 11, color='#626c70')
out = Path(__file__).resolve().parents[1] / 'docs/design/cho-sai-gon-mat-bang-v1.png'
fig.savefig(out, bbox_inches='tight', pad_inches=.25, facecolor=PAPER)
plt.close(fig)
