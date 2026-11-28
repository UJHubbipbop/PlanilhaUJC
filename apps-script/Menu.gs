/**
 * MENU DA PLANILHA (ferramentas administrativas do proprietario)
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Painel de Recrutamento')
    .addItem('Sincronizar com Planilha Original (Substituir Tudo)', 'sincronizarRecrutamentoDoZero')
    .addItem('Clonar Aba Original (Copia 1:1 Completa)', 'clonarAbaOriginal')
    .addSeparator()
    .addItem('Verificar aba recrutamento', 'inicializarAba')
    .addSeparator()
    .addItem('Configurar chaves de acesso (gera todas)', 'configurarChaves')
    .addItem('Gerar chaves dos recrutadores que faltam', 'gerarChavesFaltantes')
    .addItem('Regenerar chave de um recrutador', 'regenerarChaveRecrutador')
    .addItem('Unificar duas siglas de recrutador', 'unificarRecrutadores')
    .addItem('Mostrar chaves de acesso', 'mostrarChaves')
    .addToUi();
}
