#!/usr/bin/env python3
"""Gera os fundos de Natal (borrados, como os de sempre) a partir de fundo-claro.webp e fundo-largo.webp.

Mantém a floresta desfocada do app, troca o verde por um azul médio-escuro (noite de inverno),
acrescenta luzinhas desfocadas (vermelho, dourado, azul e branco) e uma neblina
de neve embaixo. Os flocos que caem vêm de tools/gerar-neve-natal.py. Sempre o mesmo resultado (semente fixa).

    python3 tools/gerar-fundo-natal.py     # grava em inclusiapp/assets/img/natal/
"""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps

IMG = Path(__file__).resolve().parent.parent / 'inclusiapp' / 'assets' / 'img'
SAIDA = IMG / 'natal'
CORES = [(255, 255, 255), (244, 179, 35), (232, 48, 58), (255, 255, 255), (120, 190, 255), (244, 179, 35)]


def natalizar(origem, destino, luzes, semente):
    rnd = random.Random(semente)
    base = Image.open(IMG / origem).convert('RGB')
    w, h = base.size
    # azula: tira o verde (vira cinza-azulado) e mistura com um azul de noite
    cinza = ImageOps.grayscale(base).convert('RGB')
    base = Image.blend(base, cinza, 0.75)
    gelo = Image.new('RGB', (w, h), (36, 82, 160))
    img = Image.blend(base, gelo, 0.68)
    esc = w / 720
    img = img.convert('RGB')

    def pintar(cor, pontos, desfoque, forca):
        """Um desenho por cor: máscara desfocada + cor sólida (sem borda escura)."""
        mascara = Image.new('L', (w, h), 0)
        d = ImageDraw.Draw(mascara)
        for x, y, r, a in pontos:
            d.ellipse((x - r, y - r, x + r, y + r), fill=int(a * forca))
        mascara = mascara.filter(ImageFilter.GaussianBlur(desfoque))
        img.paste(Image.new('RGB', (w, h), cor), (0, 0), mascara)

    # luzinhas desfocadas (bokeh), uma passada por cor
    por_cor = {}
    for _ in range(luzes):
        c = rnd.choice(CORES)
        por_cor.setdefault(c, []).append((rnd.uniform(0, w), rnd.uniform(0, h), rnd.uniform(20, 60) * esc, rnd.uniform(95, 160)))
    for c, pts in por_cor.items():
        pintar(c, pts, 13 * esc, 1.0)
    # neve parada, bem desfocada
    flocos = [(rnd.uniform(0, w), rnd.uniform(0, h), rnd.uniform(2.5, 8) * esc, rnd.uniform(150, 230)) for _ in range(int(luzes * 1.3))]
    pintar((255, 255, 255), flocos, 3.2 * esc, 1.0)
    img = img.convert('RGBA')
    # neblina de neve subindo do chão
    grad = Image.linear_gradient('L').resize((w, h)).transpose(Image.FLIP_TOP_BOTTOM)
    grad = grad.point(lambda v: int(max(0, v - 150) * 1.1))
    branco = Image.new('RGBA', (w, h), (255, 255, 255, 255))
    branco.putalpha(grad)
    img = Image.alpha_composite(img, branco).convert('RGB')
    SAIDA.mkdir(parents=True, exist_ok=True)
    img.save(SAIDA / destino, 'WEBP', quality=78, method=6)
    print(destino, img.size, round((SAIDA / destino).stat().st_size / 1024), 'KB')


natalizar('fundo-claro.webp', 'fundo-natal.webp', 26, 2612)
natalizar('fundo-largo.webp', 'fundo-natal-largo.webp', 30, 2613)
