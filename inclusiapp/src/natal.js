/**
 * Natal em Signária: liga os enfeites de Natal só dentro do período de NATAL
 * (src/config.js) ou com ?campanha=previa. Fora disso, não faz nada e o app
 * fica como sempre foi. Os enfeites são elementos aria-hidden (o leitor de tela
 * não os vê), parados (e só as luzinhas das portas pulsam devagar) e ficam na tela inicial (os personagens da cena ganham enfeites) e no fundo das telas claras.
 */
import { NATAL } from './config.js';

export function natalAtivo(agora = Date.now(), busca = '') {
  if (new URLSearchParams(busca).get('campanha') === 'previa') return true;
  return agora >= Date.parse(NATAL.inicio) && agora <= Date.parse(NATAL.fim);
}

function enfeite(classe) {
  const el = document.createElement('div');
  el.className = classe;
  el.setAttribute('aria-hidden', 'true');
  return el;
}

export function ligarNatal(busca = location.search) {
  if (!natalAtivo(Date.now(), busca)) return false;
  document.documentElement.classList.add('natal');
  const menu = document.querySelector('.menu');
  if (!menu) return true;
  const luzes = enfeite('natal-luzes');
  for (let i = 0; i < 3; i++) luzes.appendChild(document.createElement('i'));
  menu.appendChild(luzes);
  const janela = menu.querySelector('.menu__janela');
  if (janela) {
    janela.appendChild(enfeite('natal-flocos'));
    const faixa = enfeite('natal-faixa');
    faixa.textContent = 'Natal em Signária';
    janela.appendChild(faixa);
  }
  /* enfeites nos personagens da cena: a janela é quadrada como a ilustração, então a posição é em % da imagem */
  if (janela) {
    ['aia', 'ze', 'elefante', 'urso', 'onca', 'iguana'].forEach((nome) => janela.appendChild(enfeite(`natal-enf natal-enf--${nome}`)));
  }
  return true;
}
