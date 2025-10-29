/* script.js
   Gerador de cartões (cliente) — uso para testes/sandbox apenas.
   Atualiza o cartão visual e lista resultados, permite copiar e baixar.
*/

(() => {
  // Helpers --------------------------------------------------
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  // Luhn: calcula dígito verificador para um número parcial (string de dígitos)
  function calcLuhnCheckDigit(partial) {
    // partial: all digits except final check digit
    const digits = partial.split('').map(d => parseInt(d, 10));
    // from right to left, double every second digit
    let sum = 0;
    let double = true; // we'll process from rightmost (so start toggled)
    for (let i = digits.length - 1; i >= 0; i--) {
      let val = digits[i];
      if (double) {
        val = val * 2;
        if (val > 9) val -= 9;
      }
      sum += val;
      double = !double;
    }
    // check digit such that (sum + check) % 10 == 0
    const check = (10 - (sum % 10)) % 10;
    return String(check);
  }

  function formatCardNumber(numberStr) {
    // formata em blocos de 4 (para exibição)
    return numberStr.replace(/(.{4})/g, '$1 ').trim();
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function generateExpiry() {
    const now = new Date();
    const year = now.getFullYear();
    const yy = (year + randInt(2, 6)).toString().slice(-2); // validade entre +2 e +6 anos
    const mm = String(randInt(1, 12)).padStart(2, '0');
    return `${mm}/${yy}`;
  }

  function generateCVV(isAmex = false) {
    return isAmex
      ? String(randInt(1000, 9999)) // Amex 4 dígitos
      : String(randInt(100, 999));  // Outros 3 dígitos
  }

  function isNumeric(s) {
    return /^\d+$/.test(s);
  }

  // Gera um número a partir da BIN (string) e comprimento total (16 padrão, Amex 15)
  function generateFromBin(bin, length = 16) {
    const binDigits = bin.replace(/\s+/g, '');
    const partialLen = length - 1 - binDigits.length; // sem dígito luhn
    let partial = binDigits;
    for (let i = 0; i < partialLen; i++) partial += String(randInt(0,9));
    const check = calcLuhnCheckDigit(partial);
    return partial + check;
  }

  // UI Elements ---------------------------------------------
  const binInput = $('#binInput');
  const amountInput = $('#amount');
  const floatingBtn = $('#generateBtn') || $('.floating-btn');
  const ccNumberEl = $('#cc-number');
  const ccExpEl = $('#cc-exp');
  const ccCvvEl = $('#cc-cvv');
  const lastBinEl = $('#lastBin');

  // Cria painel de resultados dentro de .generator-card (se não existir)
  const generatorCard = document.querySelector('.generator-card');
  let resultsPanel = $('#resultsPanel');
  if (!resultsPanel) {
    resultsPanel = document.createElement('div');
    resultsPanel.id = 'resultsPanel';
    resultsPanel.className = 'result-list reveal';
    resultsPanel.style.marginTop = '14px';
    generatorCard.appendChild(resultsPanel);

    // Add header row with actions
    const toolbar = document.createElement('div');
    toolbar.style.display = 'flex';
    toolbar.style.justifyContent = 'space-between';
    toolbar.style.alignItems = 'center';
    toolbar.style.marginBottom = '8px';

    const title = document.createElement('div');
    title.textContent = 'Resultados';
    title.style.fontWeight = '700';
    title.style.color = 'var(--sub)';
    toolbar.appendChild(title);

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '8px';

    const downloadBtn = document.createElement('button');
    downloadBtn.textContent = 'Baixar .txt';
    downloadBtn.className = 'btn-generate';
    downloadBtn.style.padding = '8px 12px';
    downloadBtn.style.fontSize = '13px';
    downloadBtn.addEventListener('click', () => downloadAll());
    actions.appendChild(downloadBtn);

    toolbar.appendChild(actions);
    resultsPanel.appendChild(toolbar);
  }

  // Corpo onde as linhas serão inseridas
  let resultsBody = $('#resultsBody');
  if (!resultsBody) {
    resultsBody = document.createElement('div');
    resultsBody.id = 'resultsBody';
    resultsPanel.appendChild(resultsBody);
  }

  // Feedback temporário (pequena notificação dentro do card)
  function showTempNote(text, timeout = 2000) {
    let note = $('#tempNote');
    if (!note) {
      note = document.createElement('div');
      note.id = 'tempNote';
      note.className = 'note reveal';
      note.style.position = 'relative';
      note.style.marginTop = '8px';
      generatorCard.appendChild(note);
    }
    note.textContent = text;
    note.classList.add('is-visible');
    clearTimeout(note._timeout);
    note._timeout = setTimeout(() => note.classList.remove('is-visible'), timeout);
  }

  // Renderiza uma linha de resultado
  function addResultRow(obj) {
    const row = document.createElement('div');
    row.className = 'result-row';
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.alignItems = 'center';
    row.style.padding = '8px 10px';
    row.style.borderRadius = '10px';
    row.style.marginBottom = '8px';
    row.style.background = 'linear-gradient(180deg, rgba(255,255,255,0.01), rgba(255,255,255,0.02))';
    row.style.border = '1px solid rgba(255,255,255,0.03)';

    const left = document.createElement('div');
    left.style.display = 'flex';
    left.style.flexDirection = 'column';
    left.style.gap = '2px';
    const num = document.createElement('div');
    num.textContent = formatCardNumber(obj.number);
    num.style.fontWeight = '700';
    num.style.letterSpacing = '0.03em';
    const meta = document.createElement('div');
    meta.style.fontSize = '12px';
    meta.style.color = 'var(--sub)';
    meta.textContent = `${obj.expiry} • CVV ${obj.cvv}`;
    left.appendChild(num);
    left.appendChild(meta);

    const right = document.createElement('div');
    right.style.display = 'flex';
    right.style.gap = '8px';
    right.style.alignItems = 'center';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-generate';
    copyBtn.textContent = 'Copiar';
    copyBtn.style.padding = '8px 10px';
    copyBtn.style.fontSize = '13px';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(`${obj.number}|${obj.expiry}|${obj.cvv}`)
        .then(() => {
          copyBtn.textContent = 'Copiado!';
          setTimeout(() => copyBtn.textContent = 'Copiar', 1000);
        })
        .catch(() => showTempNote('Erro ao copiar (navegador).'));
    });

    right.appendChild(copyBtn);
    row.appendChild(left);
    row.appendChild(right);
    resultsBody.insertBefore(row, resultsBody.firstChild);
  }

  // Baixar todos os resultados como TXT
  function downloadAll() {
    const rows = $$('#resultsBody .result-row');
    if (!rows.length) {
      showTempNote('Nenhum resultado para baixar.');
      return;
    }
    const lines = rows.map(r => {
      const num = r.querySelector('div > div').textContent.replace(/\s+/g, '');
      const meta = r.querySelector('div > div + div').textContent; // "MM/AA • CVV XXX"
      const m = meta.match(/(\d{2}\/\d{2}).*CVV\s*(\d{3,4})/);
      const expiry = m ? m[1] : 'MM/AA';
      const cvv = m ? m[2] : '000';
      return `${num}|${expiry}|${cvv}`;
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cards_${(new Date()).getTime()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Geração principal ---------------------------------------
  function runGenerate() {
    const bin = binInput.value.trim();
    const amount = Math.min(Math.max(parseInt(amountInput.value, 10) || 1, 1), 50);

    if (!bin) {
      showTempNote('Digite uma BIN.');
      binInput.focus();
      return;
    }
    const rawBin = bin.replace(/\s+/g, '');
    if (!isNumeric(rawBin) || rawBin.length < 4 || rawBin.length > 12) {
      showTempNote('BIN inválida. Use 4–12 dígitos apenas.');
      binInput.focus();
      return;
    }

    lastBinEl && (lastBinEl.textContent = rawBin);

    const isAmex = rawBin.startsWith('34') || rawBin.startsWith('37');
    const length = isAmex ? 15 : 16;

    // pequeno efeito UX: limpar e mostrar "gerando..."
    resultsBody.style.opacity = '0.6';
    showTempNote(`Gerando ${amount} cartão(ões)...`, 900);

    setTimeout(() => {
      for (let i = 0; i < amount; i++) {
        const number = generateFromBin(rawBin, length);
        const expiry = generateExpiry();
        const cvv = generateCVV(isAmex);
        addResultRow({ number, expiry, cvv });
      }

      // atualiza o cartão visual com o primeiro resultado mais recente
      const latest = resultsBody.querySelector('.result-row div > div');
      if (latest) {
        const latestNum = latest.textContent.replace(/\s+/g, '');
        ccNumberEl && (ccNumberEl.textContent = formatCardNumber(latestNum));
        // extrai expiry e cvv do primeiro meta
        const meta = resultsBody.querySelector('.result-row div > div + div').textContent;
        const m = meta.match(/(\d{2}\/\d{2}).*CVV\s*(\d{3,4})/);
        if (m) {
          ccExpEl && (ccExpEl.textContent = m[1]);
          ccCvvEl && (ccCvvEl.textContent = m[2]);
        }
      }

      // pequeno fade-in
      resultsBody.style.opacity = '1';
      // show success
      showTempNote(`Gerados ${amount} cartão(ões).`, 1400);
    }, 350);
  }

  // Eventos -------------------------------------------------
  if (floatingBtn) {
    floatingBtn.addEventListener('click', (e) => {
      e.preventDefault();
      runGenerate();
    });
  }

  // Enter para gerar quando estiver dentro do binInput ou amount
  [binInput, amountInput].forEach(el => {
    if (!el) return;
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        runGenerate();
      }
    });
  });

  // Pequena animação inicial para revelar elementos (ativa classes .is-visible)
  window.addEventListener('load', () => {
    // revelar os elementos marcados .reveal
    $$('.reveal').forEach((el, idx) => {
      setTimeout(() => el.classList && el.classList.add('is-visible'), 120 * idx);
    });
  });

  // Expor função para console/testes (opcional)
  window.generateFromBin = generateFromBin;
})();
