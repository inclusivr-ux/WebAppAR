#!/usr/bin/env python3
"""Gera as três camadas de neve que cai nas telas claras (tiles SVG que se repetem sem emenda).

Flocos grandes, médios e pequenos; o CSS (natal.css) desliza cada camada para baixo no ritmo dela.
Sempre o mesmo resultado (semente fixa).

    python3 tools/gerar-neve-natal.py     # grava em inclusiapp/assets/img/natal/
"""
import math
import random
from pathlib import Path

SAIDA = Path(__file__).resolve().parent.parent / 'inclusiapp' / 'assets' / 'img' / 'natal'


def floco(cx, cy, r, giro, op):
    """Floco de seis pontas, com dois ramos em cada ponta."""
    tr = max(1.2, r / 9)
    partes = []
    for k in range(6):
        a = giro + k * math.pi / 3
        ex, ey = cx + r * math.cos(a), cy + r * math.sin(a)
        partes.append(f'M{cx:.1f} {cy:.1f}L{ex:.1f} {ey:.1f}')
        mx, my = cx + r * .58 * math.cos(a), cy + r * .58 * math.sin(a)
        for lado in (-1, 1):
            b = a + lado * math.pi / 4
            partes.append(f'M{mx:.1f} {my:.1f}L{mx + r * .3 * math.cos(b):.1f} {my + r * .3 * math.sin(b):.1f}')
    return f'<path d="{"".join(partes)}" stroke="#fff" stroke-opacity="{op}" stroke-width="{tr:.1f}" stroke-linecap="round" fill="none"/>'


def camada(nome, w, h, quantos, raio, op, bolinhas, semente):
    rnd = random.Random(semente)
    itens = []
    # distribui sem encostar nas bordas (o tile se repete) e sem amontoar
    cols = max(1, round(math.sqrt(quantos * w / h)))
    linhas = math.ceil(quantos / cols)
    celulas = [(i, j) for i in range(cols) for j in range(linhas)]
    rnd.shuffle(celulas)
    for i, j in celulas[:quantos]:
        r = rnd.uniform(*raio)
        cx = (i + .5) * w / cols + rnd.uniform(-.18, .18) * w / cols
        cy = (j + .5) * h / linhas + rnd.uniform(-.18, .18) * h / linhas
        cx = min(max(cx, r + 2), w - r - 2)
        cy = min(max(cy, r + 2), h - r - 2)
        if bolinhas:
            itens.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="#fff" fill-opacity="{op}"/>')
        else:
            itens.append(floco(cx, cy, r, rnd.uniform(0, math.pi / 3), op))
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{"".join(itens)}</svg>\n'
    (SAIDA / nome).write_text(svg, encoding='utf8')
    print(nome, w, h, len(svg), 'bytes')


SAIDA.mkdir(parents=True, exist_ok=True)
camada('neve-cai-1.svg', 260, 440, 4, (14, 21), .92, False, 71)   # grandes
camada('neve-cai-2.svg', 200, 320, 5, (8, 12), .85, False, 72)    # médios
camada('neve-cai-3.svg', 140, 220, 7, (1.4, 2.6), .9, True, 73)   # pontinhos
