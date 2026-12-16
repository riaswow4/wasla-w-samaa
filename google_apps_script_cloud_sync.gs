function doGet(e) {
  var ws = (e && e.parameter && e.parameter.workspace) ? String(e.parameter.workspace) : 'wasla_wa_samaa_shared_db';
  var cb = (e && e.parameter && e.parameter.callback) ? String(e.parameter.callback).replace(/[^a-zA-Z0-9_$]/g, '') : '';
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('WS_' + ws);
  var output = raw ? raw : JSON.stringify({ ok: true, workspace: ws, data: null });
  if (cb) {
    return ContentService.createTextOutput(cb + '(' + output + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(output).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var body = (e && e.postData && e.postData.contents) ? JSON.parse(e.postData.contents) : {};
  var ws = body.workspace ? String(body.workspace) : 'wasla_wa_samaa_shared_db';
  var props = PropertiesService.getScriptProperties();
  props.setProperty('WS_' + ws, JSON.stringify(body));
  return ContentService.createTextOutput(JSON.stringify({ ok: true, workspace: ws, updatedAt: Date.now() }))
    .setMimeType(ContentService.MimeType.JSON);
}
