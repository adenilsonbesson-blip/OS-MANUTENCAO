const SHEET_USUARIOS = 'Usuarios';
const SHEET_ORDENS = 'Ordens_de_Servico';
const BLOCOS_VALIDOS = ['GUARAPARI', 'PARATI', 'CAMBORIU', 'ARARUAMA', 'CENTRAL'];

function isValidBloco(bloco) {
  return BLOCOS_VALIDOS.includes(String(bloco || '').trim().toUpperCase());
}

function doGet() {
  initDatabase();
  return ContentService.createTextOutput(JSON.stringify({ ok: true, status: 'API Manutenção Condomínio Online' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  initDatabase();
  try {
    const req = JSON.parse(e.postData.contents);
    const action = req.action;
    let result;

    switch (action) {
      case 'loginUser':
        result = loginUser(req.usuario, req.senha);
        break;
      case 'changeMyPassword':
        result = changeMyPassword(req.currentPass, req.newPass, req.currentUser);
        break;
      case 'resetUserPassword':
        result = resetUserPassword(req.userId, req.newPass, req.adminUser);
        break;
      case 'getUsers':
        result = { success: true, users: getUsers(req.adminUser) };
        break;
      case 'saveUser':
        result = saveUser(req.payload, req.adminUser);
        break;
      case 'editUser':
        result = editUser(req.payload, req.adminUser);
        break;
      case 'deleteUser':
        result = deleteUser(req.userId, req.adminUser);
        break;
      case 'toggleUserStatus':
        result = toggleUserStatus(req.userId, req.adminUser);
        break;
      case 'getResponsaveis':
        result = { success: true, list: getResponsaveis() };
        break;
      case 'createOrder':
        result = createOrder(req.orderData, req.currentUser);
        break;
      case 'getOrders':
        result = { success: true, orders: getOrders(req.currentUser, req.filtroBloco) };
        break;
      case 'completeOrder':
        result = completeOrder(req.numeroOS, req.currentUser);
        break;
      case 'editOrder':
        result = editOrder(req.orderData, req.currentUser);
        break;
      case 'deleteOrder':
        result = deleteOrder(req.numeroOS, req.currentUser);
        break;
      default:
        result = { success: false, message: 'Ação inválida.' };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function hashPassword(password) {
  const rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password, Utilities.Charset.UTF_8);
  return rawHash.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
}

const TZ_BR = 'America/Sao_Paulo';

function formatNow() {
  return Utilities.formatDate(new Date(), TZ_BR, 'dd/MM/yyyy HH:mm:ss');
}

function formatCellDateTime(val, includeSeconds) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, TZ_BR, includeSeconds ? 'dd/MM/yyyy HH:mm:ss' : 'dd/MM/yyyy HH:mm');
  }
  let s = String(val).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/);
  if (isoMatch) {
    const sec = includeSeconds && isoMatch[5] ? ':' + isoMatch[5] : '';
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]} ${isoMatch[4]}${sec}`;
  }
  if (s.includes('GMT') || s.includes('Hora') || s.includes('Standard Time')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return Utilities.formatDate(d, TZ_BR, includeSeconds ? 'dd/MM/yyyy HH:mm:ss' : 'dd/MM/yyyy HH:mm');
    }
    s = s.replace(/\s*GMT.*$/i, '').trim();
  }
  return s;
}

function initDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let userSheet = ss.getSheetByName(SHEET_USUARIOS);
  if (!userSheet) {
    userSheet = ss.insertSheet(SHEET_USUARIOS);
    userSheet.appendRow(['ID', 'Usuario', 'Senha_Hash', 'Nome_Completo', 'Perfil', 'Bloco', 'Especialidade', 'Ativo']);
    userSheet.getRange(1, 1, 1, 8).setFontWeight('bold');
  }

  if (userSheet.getLastRow() <= 1) {
    userSheet.appendRow([
      1,
      'admin',
      hashPassword('admin123'),
      'Administrador Geral',
      'Administrador',
      'Todos',
      'N/A',
      'Sim'
    ]);
  }

  let osSheet = ss.getSheetByName(SHEET_ORDENS);
  if (!osSheet) {
    osSheet = ss.insertSheet(SHEET_ORDENS);
    osSheet.appendRow([
      'Numero_OS',
      'Data_Hora_Abertura',
      'Bloco',
      'Apartamento',
      'Solicitante',
      'Data_Hora_Execucao',
      'Tipo_Servico',
      'Descricao_Servico',
      'Nome_Responsavel',
      'Usuario_Responsavel',
      'Nome_Porteiro',
      'Status',
      'Data_Hora_Conclusao'
    ]);
    osSheet.getRange(1, 1, 1, 13).setFontWeight('bold');
  }
}

function loginUser(usuario, senha) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
  const data = sheet.getDataRange().getValues();
  const hash = hashPassword(String(senha || '').trim());
  const userClean = String(usuario || '').trim().toLowerCase();

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (String(row[1]).trim().toLowerCase() === userClean && row[2] === hash) {
      if (row[7] !== 'Sim') {
        return { success: false, message: 'Usuário desativado pelo administrador.' };
      }
      return {
        success: true,
        user: {
          id: row[0],
          usuario: row[1],
          nome: row[3],
          perfil: row[4],
          bloco: row[5],
          especialidade: row[6]
        }
      };
    }
  }
  return { success: false, message: 'Usuário ou senha inválidos.' };
}

function changeMyPassword(currentPass, newPass, currentUser) {
  if (!currentUser) return { success: false, message: 'Sessão inválida.' };
  if (!newPass || newPass.trim().length < 4) {
    return { success: false, message: 'A nova senha deve ter pelo menos 4 caracteres.' };
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
  const data = sheet.getDataRange().getValues();
  const currHash = hashPassword(currentPass.trim());

  for (let i = 1; i < data.length; i++) {
    if (Number(data[i][0]) === Number(currentUser.id)) {
      if (data[i][2] !== currHash) {
        return { success: false, message: 'Senha atual incorreta.' };
      }
      sheet.getRange(i + 1, 3).setValue(hashPassword(newPass.trim()));
      return { success: true, message: 'Senha alterada com sucesso!' };
    }
  }
  return { success: false, message: 'Usuário não encontrado.' };
}

function resetUserPassword(userId, newPass, adminUser) {
  if (!adminUser || adminUser.perfil !== 'Administrador') {
    return { success: false, message: 'Acesso negado.' };
  }
  if (!newPass || newPass.trim().length < 4) {
    return { success: false, message: 'A nova senha deve ter pelo menos 4 caracteres.' };
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (Number(data[i][0]) === Number(userId)) {
      sheet.getRange(i + 1, 3).setValue(hashPassword(newPass.trim()));
      return { success: true, message: 'Senha redefinida com sucesso!' };
    }
  }
  return { success: false, message: 'Usuário não encontrado.' };
}

function getUsers(adminUser) {
  if (!adminUser || adminUser.perfil !== 'Administrador') {
    throw new Error('Acesso negado.');
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
  const data = sheet.getDataRange().getValues();
  const users = [];
  for (let i = 1; i < data.length; i++) {
    users.push({
      id: data[i][0],
      usuario: data[i][1],
      nome: data[i][3],
      perfil: data[i][4],
      bloco: data[i][5],
      especialidade: data[i][6],
      ativo: data[i][7]
    });
  }
  return users;
}

function saveUser(payload, adminUser) {
  if (!adminUser || adminUser.perfil !== 'Administrador') {
    return { success: false, message: 'Acesso negado.' };
  }
  if (payload.perfil === 'Portaria' && !isValidBloco(payload.bloco)) {
    return { success: false, message: 'Bloco inválido.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
    const data = sheet.getDataRange().getValues();
    const usuarioClean = payload.usuario.trim().toLowerCase();

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][1]).trim().toLowerCase() === usuarioClean) {
        return { success: false, message: 'Este nome de usuário já está cadastrado.' };
      }
    }

    let maxId = 0;
    for (let i = 1; i < data.length; i++) {
      const idVal = Number(data[i][0]);
      if (!isNaN(idVal) && idVal > maxId) maxId = idVal;
    }
    const newId = maxId + 1;

    sheet.appendRow([
      newId,
      payload.usuario.trim(),
      hashPassword(payload.senha.trim()),
      payload.nome.trim(),
      payload.perfil,
      payload.perfil === 'Portaria' ? payload.bloco : (payload.perfil === 'Administrador' ? 'Todos' : 'N/A'),
      payload.perfil === 'Responsavel' ? payload.especialidade : 'N/A',
      'Sim'
    ]);
    return { success: true, message: 'Usuário cadastrado com sucesso!' };
  } finally {
    lock.releaseLock();
  }
}

function editUser(payload, adminUser) {
  if (!adminUser || adminUser.perfil !== 'Administrador') {
    return { success: false, message: 'Acesso negado.' };
  }
  if (!payload || !payload.id) {
    return { success: false, message: 'Usuário inválido.' };
  }
  if (payload.perfil === 'Portaria' && !isValidBloco(payload.bloco)) {
    return { success: false, message: 'Bloco inválido.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
    const data = sheet.getDataRange().getValues();
    const targetId = Number(payload.id);
    const usuarioClean = String(payload.usuario || '').trim().toLowerCase();
    let rowIndex = -1;

    for (let i = 1; i < data.length; i++) {
      const rowId = Number(data[i][0]);
      if (rowId === targetId) {
        rowIndex = i;
      } else if (String(data[i][1]).trim().toLowerCase() === usuarioClean) {
        return { success: false, message: 'Este nome de usuário já está em uso por outra conta.' };
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'Usuário não encontrado.' };
    }

    const rowNum = rowIndex + 1;
    const blocoFinal = payload.perfil === 'Portaria' ? payload.bloco : (payload.perfil === 'Administrador' ? 'Todos' : 'N/A');
    const espFinal = payload.perfil === 'Responsavel' ? payload.especialidade : 'N/A';
    const ativoFinal = payload.ativo === 'Não' ? 'Não' : 'Sim';

    sheet.getRange(rowNum, 2).setValue(String(payload.usuario).trim());
    sheet.getRange(rowNum, 4).setValue(String(payload.nome).trim());
    sheet.getRange(rowNum, 5).setValue(payload.perfil);
    sheet.getRange(rowNum, 6).setValue(blocoFinal);
    sheet.getRange(rowNum, 7).setValue(espFinal);
    sheet.getRange(rowNum, 8).setValue(ativoFinal);

    return { success: true, message: 'Usuário atualizado com sucesso!' };
  } finally {
    lock.releaseLock();
  }
}

function deleteUser(userId, adminUser) {
  if (!adminUser || adminUser.perfil !== 'Administrador') {
    return { success: false, message: 'Acesso negado.' };
  }
  if (Number(userId) === Number(adminUser.id)) {
    return { success: false, message: 'Você não pode excluir o próprio usuário logado.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (Number(data[i][0]) === Number(userId)) {
        sheet.deleteRow(i + 1);
        return { success: true, message: 'Usuário excluído com sucesso!' };
      }
    }
    return { success: false, message: 'Usuário não encontrado.' };
  } finally {
    lock.releaseLock();
  }
}

function toggleUserStatus(userId, adminUser) {
  if (!adminUser || adminUser.perfil !== 'Administrador') {
    return { success: false, message: 'Acesso negado.' };
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (Number(data[i][0]) === Number(userId)) {
      const novoStatus = data[i][7] === 'Sim' ? 'Não' : 'Sim';
      sheet.getRange(i + 1, 8).setValue(novoStatus);
      return { success: true };
    }
  }
  return { success: false, message: 'Usuário não encontrado.' };
}

function getResponsaveis() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USUARIOS);
  const data = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < data.length; i++) {
    if (data[i][4] === 'Responsavel' && data[i][7] === 'Sim') {
      list.push({
        usuario: data[i][1],
        nome: data[i][3],
        especialidade: data[i][6]
      });
    }
  }
  return list;
}

function createOrder(orderData, currentUser) {
  if (!currentUser || (currentUser.perfil !== 'Portaria' && currentUser.perfil !== 'Administrador')) {
    return { success: false, message: 'Sem permissão para abrir chamados.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_ORDENS);
    const lastRow = sheet.getLastRow();
    let nextNum = 1;

    if (lastRow > 1) {
      const lastOS = String(sheet.getRange(lastRow, 1).getValue());
      const parsed = parseInt(lastOS.replace(/\D/g, ''), 10);
      if (!isNaN(parsed)) nextNum = parsed + 1;
    }

    const numeroOS = 'OS-' + ('0000' + nextNum).slice(-4);
    const blocoFinal = currentUser.perfil === 'Portaria' ? currentUser.bloco : orderData.bloco;
    const abertura = formatNow();

    sheet.appendRow([
      numeroOS,
      "'" + abertura,
      blocoFinal,
      orderData.apartamento.trim(),
      orderData.solicitante.trim(),
      "'" + formatCellDateTime(orderData.dataHoraExecucao, false),
      orderData.tipoServico,
      orderData.descricao.trim(),
      orderData.nomeResponsavel,
      orderData.usuarioResponsavel,
      orderData.nomePorteiro.trim(),
      'Em Aberto',
      ''
    ]);

    return { success: true, numeroOS: numeroOS, message: `Ordem ${numeroOS} registrada com sucesso!` };
  } finally {
    lock.releaseLock();
  }
}

function getOrders(currentUser, filtroBloco) {
  if (!currentUser) return [];
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_ORDENS);
  const data = sheet.getDataRange().getValues();
  const orders = [];

  for (let i = data.length - 1; i >= 1; i--) {
    const r = data[i];
    const order = {
      numeroOS: String(r[0]),
      dataAbertura: formatCellDateTime(r[1], true),
      bloco: String(r[2]),
      apartamento: String(r[3]),
      solicitante: String(r[4]),
      dataExecucao: formatCellDateTime(r[5], false),
      tipoServico: String(r[6]),
      descricao: String(r[7]),
      nomeResponsavel: String(r[8]),
      usuarioResponsavel: String(r[9]),
      nomePorteiro: String(r[10]),
      status: String(r[11]),
      dataConclusao: formatCellDateTime(r[12], true)
    };

    if (currentUser.perfil === 'Administrador') {
      if (!filtroBloco || filtroBloco === 'Todos' || order.bloco.toUpperCase() === String(filtroBloco).toUpperCase()) {
        orders.push(order);
      }
    } else if (currentUser.perfil === 'Portaria') {
      if (order.bloco.toUpperCase() === String(currentUser.bloco).toUpperCase()) {
        orders.push(order);
      }
    } else if (currentUser.perfil === 'Responsavel') {
      if (order.usuarioResponsavel === currentUser.usuario) {
        orders.push(order);
      }
    }
  }
  return orders;
}

function completeOrder(numeroOS, currentUser) {
  if (!currentUser || (currentUser.perfil !== 'Responsavel' && currentUser.perfil !== 'Administrador')) {
    return { success: false, message: 'Sem permissão para dar baixa.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_ORDENS);
    const data = sheet.getDataRange().getValues();

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(numeroOS)) {
        if (currentUser.perfil === 'Responsavel' && data[i][9] !== currentUser.usuario) {
          return { success: false, message: 'Esta ordem pertence a outro responsável.' };
        }
        if (data[i][11] === 'Executado') {
          return { success: false, message: 'Esta ordem já foi concluída.' };
        }
        const conclusao = formatNow();
        sheet.getRange(i + 1, 12).setValue('Executado');
        sheet.getRange(i + 1, 13).setValue("'" + conclusao);
        return { success: true, dataConclusao: conclusao };
      }
    }
    return { success: false, message: 'Ordem não encontrada.' };
  } finally {
    lock.releaseLock();
  }
}

function editOrder(orderData, currentUser) {
  if (!currentUser || (currentUser.perfil !== 'Portaria' && currentUser.perfil !== 'Administrador')) {
    return { success: false, message: 'Sem permissão para editar ordens.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_ORDENS);
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(orderData.numeroOS)) {
        if (currentUser.perfil === 'Portaria' && String(data[i][2]).toUpperCase() !== String(currentUser.bloco).toUpperCase()) {
          return { success: false, message: 'Você só pode editar ordens do seu próprio bloco.' };
        }
        const rowNum = i + 1;
        const blocoFinal = currentUser.perfil === 'Portaria' ? currentUser.bloco : orderData.bloco;
        sheet.getRange(rowNum, 3).setValue(blocoFinal);
        sheet.getRange(rowNum, 4).setValue(orderData.apartamento.trim());
        sheet.getRange(rowNum, 5).setValue(orderData.solicitante.trim());
        sheet.getRange(rowNum, 6).setValue("'" + formatCellDateTime(orderData.dataHoraExecucao, false));
        sheet.getRange(rowNum, 7).setValue(orderData.tipoServico);
        sheet.getRange(rowNum, 8).setValue(orderData.descricao.trim());
        sheet.getRange(rowNum, 9).setValue(orderData.nomeResponsavel);
        sheet.getRange(rowNum, 10).setValue(orderData.usuarioResponsavel);
        sheet.getRange(rowNum, 11).setValue(orderData.nomePorteiro.trim());
        return { success: true, message: `Ordem ${orderData.numeroOS} atualizada com sucesso!` };
      }
    }
    return { success: false, message: 'Ordem não encontrada.' };
  } finally {
    lock.releaseLock();
  }
}

function deleteOrder(numeroOS, currentUser) {
  if (!currentUser || (currentUser.perfil !== 'Portaria' && currentUser.perfil !== 'Administrador')) {
    return { success: false, message: 'Sem permissão para excluir ordens.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_ORDENS);
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(numeroOS)) {
        if (currentUser.perfil === 'Portaria' && String(data[i][2]).toUpperCase() !== String(currentUser.bloco).toUpperCase()) {
          return { success: false, message: 'Você só pode excluir ordens do seu próprio bloco.' };
        }
        sheet.deleteRow(i + 1);
        return { success: true, message: `Ordem ${numeroOS} excluída com sucesso!` };
      }
    }
    return { success: false, message: 'Ordem não encontrada.' };
  } finally {
    lock.releaseLock();
  }
}
