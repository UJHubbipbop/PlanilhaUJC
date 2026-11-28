/**
 * CONTROLE DE ACESSO POR CHAVES
 *
 * - ADMIN_KEY: somente o proprietario da planilha. Pode tudo (inclusive atribuir recrutador).
 * - RECRUITER_KEYS: uma chave por recrutador (sigla, ex.: CM). Cada recrutador pode
 *   alterar status e adicionar registros; o historico fica assinado com a sigla dele.
 *
 * As chaves ficam em Propriedades do Script (nunca no repositorio do GitHub).
 */

var PROP_ADMIN_KEY = 'ADMIN_KEY';
var PROP_RECRUITER_KEYS = 'RECRUITER_KEYS'; // JSON: { "CM": "chave...", "VT": "chave..." }

/**
 * Retorna a sessao { papel, sigla, autor } ou null se a chave for invalida.
 * papel: 'admin' | 'recrutador'
 */
function autenticar(chave) {
  if (!chave) return null;
  var props = PropertiesService.getScriptProperties();
  var admin = props.getProperty(PROP_ADMIN_KEY);

  if (admin && compararSeguro(chave, admin)) {
    return { papel: 'admin', sigla: '', autor: 'Proprietario' };
  }

  var mapa = lerChavesRecrutadores();
  var achada = '';
  for (var sigla in mapa) {
    if (compararSeguro(chave, mapa[sigla])) achada = sigla;
  }
  if (achada) return { papel: 'recrutador', sigla: achada, autor: achada };
  return null;
}

function exigirAdmin(sessao) {
  if (!sessao || sessao.papel !== 'admin') {
    var err = new Error('Apenas o proprietario da planilha pode fazer esta alteracao.');
    err.codigo = 'SEM_PERMISSAO';
    throw err;
  }
}

/** Admin e recrutadores podem alterar status e adicionar registros. */
function exigirEdicao(sessao) {
  if (!sessao || (sessao.papel !== 'admin' && sessao.papel !== 'recrutador')) {
    var err = new Error('Sem permissao para alterar dados.');
    err.codigo = 'SEM_PERMISSAO';
    throw err;
  }
}

function lerChavesRecrutadores() {
  var bruto = PropertiesService.getScriptProperties().getProperty(PROP_RECRUITER_KEYS);
  if (!bruto) return {};
  try {
    var obj = JSON.parse(bruto);
    return (obj && typeof obj === 'object') ? obj : {};
  } catch (e) {
    return {};
  }
}

function salvarChavesRecrutadores(mapa) {
  PropertiesService.getScriptProperties().setProperty(PROP_RECRUITER_KEYS, JSON.stringify(mapa));
}

function compararSeguro(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  var r = 0;
  for (var i = 0; i < a.length; i++) {
    r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return r === 0;
}

function gerarChave() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

/**
 * Gera (ou regenera) TODAS as chaves: proprietario + uma por recrutador de
 * RECRUTADORES_INICIAIS. Invalida as chaves anteriores.
 */
function configurarChaves() {
  var ui = SpreadsheetApp.getUi();
  var props = PropertiesService.getScriptProperties();

  if (props.getProperty(PROP_ADMIN_KEY)) {
    var resp = ui.alert(
      'Regenerar todas as chaves',
      'Ja existem chaves configuradas. Gerar novas chaves invalida TODAS as atuais (proprietario e recrutadores). Continuar?',
      ui.ButtonSet.YES_NO
    );
    if (resp !== ui.Button.YES) return;
  }

  var mapa = {};
  RECRUTADORES_INICIAIS.forEach(function (sigla) { mapa[sigla] = gerarChave(); });

  props.setProperty(PROP_ADMIN_KEY, gerarChave());
  salvarChavesRecrutadores(mapa);
  mostrarChaves();
}

/**
 * Cria chaves apenas para as siglas de RECRUTADORES_INICIAIS que ainda nao tem,
 * sem invalidar as chaves ja distribuidas.
 */
function gerarChavesFaltantes() {
  var ui = SpreadsheetApp.getUi();
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty(PROP_ADMIN_KEY)) props.setProperty(PROP_ADMIN_KEY, gerarChave());

  var mapa = lerChavesRecrutadores();
  var novas = [];
  RECRUTADORES_INICIAIS.forEach(function (sigla) {
    if (!mapa[sigla]) {
      mapa[sigla] = gerarChave();
      novas.push(sigla);
    }
  });
  salvarChavesRecrutadores(mapa);

  if (novas.length === 0) {
    ui.alert('Nada a fazer', 'Todos os recrutadores da lista ja possuem chave.', ui.ButtonSet.OK);
    return;
  }
  var linhas = novas.map(function (s) { return s + ': ' + mapa[s]; }).join('\n');
  ui.alert('Chaves criadas', 'Novas chaves (as anteriores continuam validas):\n\n' + linhas, ui.ButtonSet.OK);
}

/**
 * Gera uma nova chave para UM recrutador (ex.: a dele vazou), sem afetar os demais.
 */
function regenerarChaveRecrutador() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('Regenerar chave de recrutador', 'Digite a sigla (ex.: CM):', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;

  var sigla = normalizarSiglaRecrutador(res.getResponseText());
  if (!sigla) {
    ui.alert('Sigla invalida', 'Use de 2 a 5 letras, ex.: CM.', ui.ButtonSet.OK);
    return;
  }
  var mapa = lerChavesRecrutadores();
  mapa[sigla] = gerarChave();
  salvarChavesRecrutadores(mapa);
  ui.alert('Nova chave de ' + sigla, mapa[sigla] + '\n\nA chave anterior desse recrutador deixou de funcionar.', ui.ButtonSet.OK);
}

function mostrarChaves() {
  var ui = SpreadsheetApp.getUi();
  var props = PropertiesService.getScriptProperties();
  var admin = props.getProperty(PROP_ADMIN_KEY);
  var mapa = lerChavesRecrutadores();
  var siglas = Object.keys(mapa);

  if (!admin || siglas.length === 0) {
    ui.alert('Chaves nao configuradas', 'Use o menu "Configurar chaves de acesso" primeiro.', ui.ButtonSet.OK);
    return;
  }

  var linhas = siglas.map(function (s) { return s + ': ' + mapa[s]; }).join('\n');
  ui.alert(
    'Chaves de acesso do site',
    'CHAVE DO PROPRIETARIO (nao compartilhe):\n' + admin +
    '\n\nCHAVES DOS RECRUTADORES (uma para cada, envie por canal privado):\n' + linhas,
    ui.ButtonSet.OK
  );
}
