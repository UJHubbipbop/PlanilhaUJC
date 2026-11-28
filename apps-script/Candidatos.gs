/**
 * OPERACOES DE LEITURA E ESCRITA DE CANDIDATOS
 */

function getCandidates() {
  var sheet = getOuCriarAbaRecrutamento();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var data = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  var candidates = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    // Se linha inteira estiver vazia (sem ID e sem Nome)
    if (!row[0] && !row[1] && !row[9]) continue;

    var nome = escolherNome(row[COL.NOME - 1], row[COL.NOME_FORM - 1]);
    var telefone = escolherTelefone(row[COL.TELEFONE - 1], row[COL.TEL_FORM - 1]);
    var email = escolherEmail(row[COL.EMAIL - 1], row[COL.EMAIL_FORM - 1]);

    var valorColCelula = row[COL.CELULA - 1];
    var valorColRecrutador = row[COL.RECRUTADOR - 1];

    var siglaRec = normalizarSiglaRecrutador(valorColRecrutador) || normalizarSiglaRecrutador(valorColCelula);
    var celulaLimpa = normalizarCelula(valorColCelula);

    candidates.push({
      id: String(row[COL.ID - 1] || ('rec-' + (i + 1))),
      nome: nome,
      celular: telefone,
      email: email,
      celula: celulaLimpa,
      status: normalizarStatus(row[COL.SITUACAO - 1]),
      recrutador: siglaRec || RECRUTADOR_VAZIO,
      prioridade: String(row[COL.PRIORIDADE - 1] || '').trim(),
      redesSociais: String(row[COL.REDES_SOCIAIS - 1] || '').trim(),
      municipio: String(row[COL.MUNICIPIO - 1] || '').trim(),
      regiaoMunicipal: String(row[COL.REGIAO_MUNICIPAL - 1] || '').trim(),
      trabalho: String(row[COL.ATUACAO_PROFISSIONAL - 1] || '').trim(),
      setorEstrategico: String(row[COL.SETOR_ESTRATEGICO - 1] || '').trim(),
      regimeContratual: String(row[COL.REGIME_CONTRATUAL - 1] || '').trim(),
      nivelEnsino: String(row[COL.NIVEL_ENSINO - 1] || '').trim(),
      entidadeAtua: String(row[COL.ENTIDADE_ATUA - 1] || '').trim(),
      motivoInscricao: String(row[COL.MOTIVO_ORGANIZAR - 1] || '').trim(),
      idade: Number(row[COL.IDADE - 1]) || null,
      genero: String(row[COL.GENERO - 1] || '').trim(),
      pronomes: String(row[COL.PRONOMES - 1] || '').trim(),
      comoAcompanhava: String(row[COL.COMO_ACOMPANHAVA - 1] || '').trim(),
      dataInscricao: formatarData(row[COL.DATA_INSCRICAO - 1]),
      avisos: lerHistorico(row[COL.HISTORICO - 1]),
      ultimaAtualizacao: row[COL.ULTIMA_ATUALIZACAO - 1] ? formatarData(row[COL.ULTIMA_ATUALIZACAO - 1]) : ''
    });
  }
  return candidates;
}

function ehNomeValido(valor) {
  if (!valor || valor instanceof Date) return false;
  var s = String(valor).trim();
  if (!s || s.indexOf('@') !== -1) return false;
  if (/^\d+$/.test(s)) return false;
  if (/gmt|hor[aá]rio/i.test(s)) return false;
  return /[a-zA-ZÀ-ÿ]{2,}/.test(s);
}

function escolherNome(colPrincipal, colFormulario) {
  if (ehNomeValido(colFormulario)) return String(colFormulario).trim();
  if (ehNomeValido(colPrincipal)) return String(colPrincipal).trim();
  return String(colFormulario || colPrincipal || 'Sem nome').trim();
}

function escolherTelefone(colPrincipal, colFormulario) {
  var dForm = String(colFormulario || '').replace(/\D/g, '');
  if (dForm.length >= 8) return String(colFormulario).trim();
  var dPrin = String(colPrincipal || '').replace(/\D/g, '');
  if (dPrin.length >= 8) return String(colPrincipal).trim();
  return String(colFormulario || colPrincipal || '').trim();
}

function escolherEmail(colPrincipal, colFormulario) {
  var eForm = String(colFormulario || '').trim();
  if (eForm.indexOf('@') !== -1) return eForm;
  var ePrin = String(colPrincipal || '').trim();
  if (ePrin.indexOf('@') !== -1) return ePrin;
  return eForm || ePrin || '';
}

function normalizarSiglaRecrutador(valor) {
  if (!valor) return '';
  var bruto = String(valor).trim();
  if (!bruto) return '';
  if (/nao atribu|não atribu|^ujc$|^trabalhadores|^geral$/i.test(bruto)) return '';
  if (/\d/.test(bruto) || /gmt|hor[aá]rio|email/i.test(bruto)) return '';

  var limpo = bruto
    .replace(/^cmrd\b/i, '')
    .replace(/[.*,\s\-_/()]/g, '')
    .toUpperCase();

  if (!/^[A-Z]{2,5}$/.test(limpo)) return '';
  if (limpo === 'UJC' || limpo === 'GERAL') return '';
  return limpo;
}

function normalizarCelula(valor) {
  var s = String(valor || '').toLowerCase().trim();
  if (s.includes('trabalhador')) return 'Trabalhadores Genericos';
  return 'UJC';
}

/**
 * Se RECRUTADOR_SO_EDITA_PROPRIOS estiver ligado, bloqueia recrutador em candidato de outro.
 * Retorna null se liberado, ou um objeto de erro para devolver ao site.
 */
function verificarPermissaoNaLinha(sheet, rowNum, sessao) {
  if (!sessao || sessao.papel === 'admin' || !RECRUTADOR_SO_EDITA_PROPRIOS) return null;
  var atual = normalizarSiglaRecrutador(sheet.getRange(rowNum, COL.RECRUTADOR).getValue()) ||
              normalizarSiglaRecrutador(sheet.getRange(rowNum, COL.CELULA).getValue());
  if (atual !== sessao.sigla) {
    return { ok: false, erro: 'Voce so pode alterar candidatos atribuidos a voce (' + sessao.sigla + ').' };
  }
  return null;
}

function updateCandidateStatus(candidateId, newStatus, sessao) {
  return comLock(function () {
    var sheet = getOuCriarAbaRecrutamento();
    var rowNum = encontrarLinhaPorId(sheet, candidateId);
    if (rowNum === -1) return { ok: false, erro: 'Candidato nao encontrado.' };

    var bloqueio = verificarPermissaoNaLinha(sheet, rowNum, sessao);
    if (bloqueio) return bloqueio;

    var statusNormalizado = normalizarStatus(newStatus);
    sheet.getRange(rowNum, COL.SITUACAO).setValue(statusNormalizado);
    sheet.getRange(rowNum, COL.ULTIMA_ATUALIZACAO).setValue(new Date().toISOString());
    var aviso = adicionarAvisoInterno(sheet, rowNum, 'Status alterado para: ' + statusNormalizado, 'status_change', sessao);
    return { ok: true, status: statusNormalizado, aviso: aviso };
  });
}

function assignCandidateRecruiter(candidateId, newRecruiter, sessao) {
  return comLock(function () {
    var sigla = normalizarSiglaRecrutador(newRecruiter);
    var recrutador = sigla || RECRUTADOR_VAZIO;
    var sheet = getOuCriarAbaRecrutamento();
    var rowNum = encontrarLinhaPorId(sheet, candidateId);
    if (rowNum === -1) return { ok: false, erro: 'Candidato nao encontrado.' };

    var celAtual = sheet.getRange(rowNum, COL.CELULA).getValue();
    sheet.getRange(rowNum, COL.CELULA).setValue(normalizarCelula(celAtual));

    sheet.getRange(rowNum, COL.RECRUTADOR).setValue(recrutador);
    sheet.getRange(rowNum, COL.ULTIMA_ATUALIZACAO).setValue(new Date().toISOString());
    var aviso = adicionarAvisoInterno(sheet, rowNum, 'Recrutador atribuido: ' + recrutador, 'aviso', sessao);
    return { ok: true, recrutador: recrutador, aviso: aviso };
  });
}

function addCandidateAviso(candidateId, texto, sessao) {
  var txt = String(texto || '').trim();
  if (!txt) return { ok: false, erro: 'O texto da anotacao esta vazio.' };
  if (txt.length > 2000) return { ok: false, erro: 'Anotacao muito longa (maximo 2000 caracteres).' };

  return comLock(function () {
    var sheet = getOuCriarAbaRecrutamento();
    var rowNum = encontrarLinhaPorId(sheet, candidateId);
    if (rowNum === -1) return { ok: false, erro: 'Candidato nao encontrado.' };

    var bloqueio = verificarPermissaoNaLinha(sheet, rowNum, sessao);
    if (bloqueio) return bloqueio;

    var aviso = adicionarAvisoInterno(sheet, rowNum, txt, 'anotacao', sessao);
    sheet.getRange(rowNum, COL.ULTIMA_ATUALIZACAO).setValue(new Date().toISOString());
    return { ok: true, aviso: aviso };
  });
}

function adicionarAvisoInterno(sheet, rowNum, texto, tipo, sessao) {
  var range = sheet.getRange(rowNum, COL.HISTORICO);
  var lista = lerHistorico(range.getValue());
  var aviso = {
    id: 'av-' + Date.now(),
    data: new Date().toISOString(),
    autor: (sessao && sessao.autor) || 'Proprietario',
    texto: texto,
    tipo: tipo || 'aviso'
  };
  lista.unshift(aviso);
  range.setValue(JSON.stringify(lista));
  return aviso;
}

function lerHistorico(valor) {
  if (!valor) return [];
  try {
    var lista = JSON.parse(valor);
    return Array.isArray(lista) ? lista : [];
  } catch (e) {
    return [{ id: 'av-legado', data: '', autor: 'Sistema', texto: String(valor) }];
  }
}

/**
 * Evita que duas edicoes simultaneas sobrescrevam dados
 */
function comLock(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}


/**
 * UNIFICAR SIGLAS: quando a mesma pessoa aparece com duas siglas (ex.: CA e CM).
 * Troca a sigla antiga pela que vai ficar em todos os candidatos, registra no historico
 * de cada um e apaga a chave de acesso da sigla antiga.
 * Depois, remova a sigla antiga de RECRUTADORES_INICIAIS em Config.gs.
 */
function unificarRecrutadores() {
  var ui = SpreadsheetApp.getUi();
  var r1 = ui.prompt('Unificar recrutadores', 'Sigla que sera SUBSTITUIDA (ex.: CA):', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  var r2 = ui.prompt('Unificar recrutadores', 'Sigla que vai FICAR (ex.: CM):', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;

  var de = normalizarSiglaRecrutador(r1.getResponseText());
  var para = normalizarSiglaRecrutador(r2.getResponseText());
  if (!de || !para || de === para) {
    ui.alert('Siglas invalidas', 'Informe duas siglas diferentes, com 2 a 5 letras.', ui.ButtonSet.OK);
    return;
  }

  var alterados = unificarSiglaRecrutador(de, para);
  ui.alert('Unificacao concluida',
    alterados + ' candidato(s) passaram de ' + de + ' para ' + para + '.\n\n' +
    'A chave de acesso de ' + de + ' foi removida; use a chave de ' + para + '.\n' +
    'Lembre-se de tirar "' + de + '" da lista RECRUTADORES_INICIAIS em Config.gs.',
    ui.ButtonSet.OK);
}

function unificarSiglaRecrutador(de, para) {
  return comLock(function () {
    var sheet = getOuCriarAbaRecrutamento();
    var lastRow = sheet.getLastRow();
    var alterados = 0;

    if (lastRow > 1) {
      var n = lastRow - 1;
      var rngRec = sheet.getRange(2, COL.RECRUTADOR, n, 1);
      var rngHist = sheet.getRange(2, COL.HISTORICO, n, 1);
      var rngUpd = sheet.getRange(2, COL.ULTIMA_ATUALIZACAO, n, 1);
      var rec = rngRec.getValues();
      var hist = rngHist.getValues();
      var upd = rngUpd.getValues();
      var agora = new Date().toISOString();

      for (var i = 0; i < n; i++) {
        if (normalizarSiglaRecrutador(rec[i][0]) !== de) continue;
        rec[i][0] = para;
        var lista = lerHistorico(hist[i][0]);
        lista.unshift({
          id: 'av-' + Date.now() + '-' + i,
          data: agora,
          autor: 'Sistema',
          texto: 'Recrutador unificado: ' + de + ' -> ' + para,
          tipo: 'aviso'
        });
        hist[i][0] = JSON.stringify(lista);
        upd[i][0] = agora;
        alterados++;
      }

      if (alterados > 0) {
        rngRec.setValues(rec);
        rngHist.setValues(hist);
        rngUpd.setValues(upd);
      }
    }

    var mapa = lerChavesRecrutadores();
    if (mapa[de]) {
      delete mapa[de];
      salvarChavesRecrutadores(mapa);
    }
    return alterados;
  });
}
