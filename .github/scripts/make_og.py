#!/usr/bin/env python3
"""Draw the 1200x630 share images in static/img/og/.

Run after adding a series or category: python3 .github/scripts/make_og.py
Needs Pillow and the macOS Chinese system fonts. No dates are drawn, so the
images do not go stale when deadlines change.
"""
import glob
import os
import re

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
OUT = os.path.join(ROOT, 'static/img/og')
FONT = '/System/Library/Fonts/Hiragino Sans GB.ttc'
BLUE, PALE, WHITE = '#17409f', '#c5d4fa', '#ffffff'


def font(size, bold=False):
    return ImageFont.truetype(FONT, size, index=2 if bold else 0)


def field(path, key):
    match = re.search(r'(?m)^%s: *"?(.*?)"? *$' % key, open(path, encoding='utf8').read())
    return match.group(1) if match else None


def wrap(draw, text, face, width):
    """Break between Latin words or anywhere in Chinese text."""
    if ' ' in text and draw.textlength(text, font=face) > width:
        head, tail = text.split(' ', 1)
        if not head.isascii() and max(draw.textlength(s, font=face) for s in (head, tail)) <= width:
            return [head, tail]
    lines, line = [], ''
    for token in re.findall(r'[A-Za-z0-9.&/+-]+ ?|.', text):
        if line and draw.textlength((line + token).rstrip(), font=face) > width:
            lines.append(line.rstrip())
            line = token.lstrip()
        else:
            line += token
    return lines + [line.rstrip()]


def draw_card(name, title, subtitle):
    image = Image.new('RGB', (1200, 630), BLUE)
    draw = ImageDraw.Draw(image)
    logo = Image.open(os.path.join(ROOT, 'static/img/icon-192.png')).convert('RGBA').resize((56, 56))
    image.paste(WHITE, (72, 64, 128, 120))
    image.paste(logo, (72, 64), logo)
    draw.text((148, 92), '台灣資安活動行事曆', font=font(30, True), fill=WHITE, anchor='lm')

    size = 88
    while True:
        face = font(size, True)
        lines = wrap(draw, title, face, 1056)
        if len(lines) <= 2 or size <= 52:
            break
        size -= 4
    y = 330 - len(lines) * size * 0.62
    for line in lines:
        draw.text((72, y), line, font=face, fill=WHITE)
        y += size * 1.28
    draw.text((72, y + 14), subtitle, font=font(38), fill=PALE)

    draw.line((72, 534, 1128, 534), fill='#4566b5', width=2)
    draw.text((72, 572), '截止倒數・歷年時程・日曆訂閱', font=font(26), fill=PALE, anchor='lm')
    draw.text((1128, 572), 'sectools.tw', font=font(26), fill=PALE, anchor='rm')
    image.quantize(64).save(os.path.join(OUT, name + '.png'), optimize=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    draw_card('home', '台灣資安活動 報名截止總整理', 'CTF 比賽・營隊・研討會・實習獎學金・證照')
    draw_card('calendar', '資安活動全年時程表', '幾月該報名什麼，一張表看完')
    draw_card('high-school', '高中生資安活動', '高中職可以參加的 CTF 比賽與資安營隊')
    subtitles = {
        'ctf': '報名截止與參賽資格', 'camps': '甄選期限與課程資訊', 'conferences': '活動日期、報名與徵稿 CFP',
        'careers': '申請期限與準備方向', 'certifications': '報名截止與考試日期'}
    text = open(os.path.join(ROOT, '_data/categories.yml'), encoding='utf8').read()
    for key, label in re.findall(r'- key: (\S+)\n  name: (.+)', text):
        draw_card(key, label, subtitles.get(key, '報名截止整理'))
    for path in glob.glob(os.path.join(ROOT, '_series/*.md')):
        draw_card(field(path, 'key'), field(path, 'name'), field(path, 'kind'))


if __name__ == '__main__':
    main()
