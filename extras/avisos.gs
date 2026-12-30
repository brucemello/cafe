// Avisa por e-mail quando o teste de alguém termina ou quando a pessoa pede mais tempo.
// Rode com a mesma conta Google dona do projeto no Firebase. Execute "instalar" uma vez.
const PROJETO = 'extracao-cafe';
const APP = 'https://brucemello.github.io/cafe/#painel';
const DIAS = 7;

function instalar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('verificar').timeBased().everyHours(1).create();
  const pessoas = lerAcessos();
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Avisos do app de café ligados',
    'Tudo certo. Contas com prazo registrado: ' + pessoas.length + '. Vou conferir de hora em hora.');
  verificar();
}

function verificar() {
  const props = PropertiesService.getScriptProperties();
  const antes = JSON.parse(props.getProperty('avisados') || '{}');
  const depois = {}, linhas = [], agora = Date.now();
  lerAcessos().forEach(p => {
    if (p.livre) return;
    const pediu = p.pedido > p.fim, acabou = agora >= p.ate && !p.fim;
    if (!pediu && !acabou) return;
    const chave = p.ate + '|' + (pediu ? p.pedido : 0);
    depois[p.uid] = chave;
    if (antes[p.uid] === chave) return;
    const dia = Utilities.formatDate(new Date(p.ate), 'America/Sao_Paulo', 'dd/MM/yyyy');
    linhas.push((p.nome || p.email) + ' (' + p.email + '): ' + (pediu ? 'pediu mais tempo. ' : '') +
      (agora >= p.ate ? 'O acesso terminou em ' : 'O acesso vai até ') + dia + '.');
  });
  if (linhas.length) {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      linhas.length === 1 ? 'App de café: 1 pessoa espera sua liberação' : 'App de café: ' + linhas.length + ' pessoas esperam sua liberação',
      linhas.join('\n') + '\n\nPara liberar: ' + APP);
  }
  props.setProperty('avisados', JSON.stringify(depois));
}

function lerAcessos() {
  const lista = [];
  let pagina = '';
  do {
    const url = 'https://firestore.googleapis.com/v1/projects/' + PROJETO +
      '/databases/(default)/documents/acessos?pageSize=300' + (pagina ? '&pageToken=' + encodeURIComponent(pagina) : '');
    const r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJETO }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Firebase respondeu ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 400));
    const j = JSON.parse(r.getContentText());
    (j.documents || []).forEach(d => {
      const f = d.fields || {}, ms = k => f[k] && f[k].timestampValue ? Date.parse(f[k].timestampValue) : 0;
      const txt = k => String((f[k] && f[k].stringValue) || '').replace(/\s+/g, ' ').slice(0, 100);
      lista.push({ uid: d.name.split('/').pop(), nome: txt('nome'), email: txt('email'), livre: !!(f.livre && f.livre.booleanValue), ate: ms('ate') || ms('inicio') + DIAS * 864e5, pedido: ms('pedido'), fim: ms('fim') });
    });
    pagina = j.nextPageToken || '';
  } while (pagina);
  return lista;
}
