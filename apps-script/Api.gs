/**
 * API JSON CONSUMIDA PELO SITE (GITHUB PAGES)
 *
 * Todas as requisicoes chegam via POST com corpo JSON enviado como text/plain
 * (evita o preflight CORS). Formato:
 *   { "acao": "dados", "chave": "<chave de acesso>", ...parametros }
 */

function doGet(e) {
  return jsonResponse({ ok: true, servico: 'painel-recrutamento', versao: 3 });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var acao = String(body.acao || '');
    var sessao = autenticar(body.chave);

    if (!sessao) {
      return jsonResponse({ ok: false, codigo: 'NAO_AUTORIZADO', erro: 'Chave de acesso invalida.' });
    }

    switch (acao) {
      case 'dados':
        return jsonResponse({
          ok: true,
          papel: sessao.papel,
          sigla: sessao.sigla,
          candidatos: getCandidates(),
          celulas: CELULAS_PADRAO,
          recrutadores: RECRUTADORES_INICIAIS,
          statusOpcoes: STATUS_OPCOES
        });

      case 'alterarStatus':
        exigirEdicao(sessao);
        return jsonResponse(updateCandidateStatus(body.id, body.status, sessao));

      case 'atribuirRecrutador':
        exigirAdmin(sessao);
        return jsonResponse(assignCandidateRecruiter(body.id, body.recrutador, sessao));

      case 'adicionarAviso':
        exigirEdicao(sessao);
        return jsonResponse(addCandidateAviso(body.id, body.texto, sessao));

      default:
        return jsonResponse({ ok: false, codigo: 'ACAO_INVALIDA', erro: 'Acao desconhecida: ' + acao });
    }
  } catch (err) {
    return jsonResponse({
      ok: false,
      codigo: err.codigo || 'ERRO_INTERNO',
      erro: String(err && err.message ? err.message : err)
    });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
