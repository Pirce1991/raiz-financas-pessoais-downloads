(() => {
  const DB_NAME = 'raiz-local-commercial-files';
  const STORE_NAME = 'handles';
  const HANDLE_KEY = 'selected-data-folder';
  const DATA_KEY = window.RAIZ_STORAGE_KEY || 'raiz-local-commercial-v1';
  const DATA_FILE = 'raiz-dados.json';
  const BACKUP_FILE = 'raiz-dados.anterior.json';
  let folderHandle = null;
  let nativeStorageInfo = null;
  let writeQueue = Promise.resolve();

  const status = message => {
    const output = document.querySelector('#dataFolderStatus');
    if (output) output.textContent = message;
  };

  function showSelectedFolder(message = '') {
    const choose = document.querySelector('#chooseDataFolder');
    const resume = document.querySelector('#resumeDataFolder');
    const change = document.querySelector('#changeDataFolder');
    if (choose) choose.classList.add('hide');
    if (resume) resume.classList.add('hide');
    if (change) change.classList.remove('hide');
    if (folderHandle) status('Pasta selecionada: ' + folderHandle.name + ' · arquivo raiz-dados.json.' + (message ? ' ' + message : ''));
  }

  function showChooseFolder(message) {
    const choose = document.querySelector('#chooseDataFolder');
    const resume = document.querySelector('#resumeDataFolder');
    const change = document.querySelector('#changeDataFolder');
    if (choose) choose.classList.remove('hide');
    if (resume) resume.classList.add('hide');
    if (change) change.classList.add('hide');
    status(message);
  }

  function showRememberedFolder(message) {
    const choose = document.querySelector('#chooseDataFolder');
    const resume = document.querySelector('#resumeDataFolder');
    const change = document.querySelector('#changeDataFolder');
    if (choose) choose.classList.add('hide');
    if (resume) resume.classList.remove('hide');
    if (change) change.classList.remove('hide');
    if (folderHandle) status('Pasta lembrada: ' + folderHandle.name + ' · arquivo raiz-dados.json. ' + message);
  }

  function showNativeFolder(message = '') {
    const choose = document.querySelector('#chooseDataFolder');
    const resume = document.querySelector('#resumeDataFolder');
    const change = document.querySelector('#changeDataFolder');
    if (choose) choose.classList.add('hide');
    if (resume) resume.classList.add('hide');
    if (change) change.classList.remove('hide');
    if (nativeStorageInfo) status('Pasta de dados: ' + nativeStorageInfo.path + ' · arquivo raiz-dados.json.' + (message ? ' ' + message : ''));
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function readHandle() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME).objectStore(STORE_NAME).get(HANDLE_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async function storeHandle(handle) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function permission(handle, request = false) {
    const options = { mode: 'readwrite' };
    let state = await handle.queryPermission(options);
    if (state !== 'granted' && request) state = await handle.requestPermission(options);
    return state;
  }

  function validSnapshot(value) {
    return value && Array.isArray(value.accounts) && Array.isArray(value.entries) &&
      Array.isArray(value.obligations) && Array.isArray(value.recurringRules) && Array.isArray(value.budgets);
  }

  async function readDataFile(handle) {
    try {
      const fileHandle = await handle.getFileHandle(DATA_FILE);
      const file = await fileHandle.getFile();
      if (!file.size) return null;
      const parsed = JSON.parse(await file.text());
      if (!validSnapshot(parsed)) throw new Error('O arquivo de dados não tem o formato esperado.');
      return parsed;
    } catch (error) {
      if (error.name === 'NotFoundError') return null;
      throw error;
    }
  }

  async function writeFile(handle, filename, contents) {
    const fileHandle = await handle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(contents);
    await writable.close();
  }

  async function saveSnapshot(snapshot) {
    if (nativeStorageInfo) {
      try {
        const response = await fetch('/api/data', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(snapshot) });
        if (!response.ok) throw new Error('Servidor local respondeu ' + response.status + '.');
        showNativeFolder('Dados salvos neste computador.');
        return true;
      } catch (error) {
        showNativeFolder('Não foi possível gravar agora. ' + error.message);
        return false;
      }
    }
    if (!folderHandle) return false;
    writeQueue = writeQueue.then(async () => {
      if (await permission(folderHandle, false) !== 'granted') {
        showRememberedFolder('Toque em “Reativar acesso” para autorizar o acesso novamente.');
        return false;
      }
      const fileHandle = await folderHandle.getFileHandle(DATA_FILE, { create: true });
      const previous = await fileHandle.getFile();
      if (previous.size) await writeFile(folderHandle, BACKUP_FILE, await previous.text());
      await writeFile(folderHandle, DATA_FILE, JSON.stringify(snapshot, null, 2));
      showSelectedFolder(previous.size ? 'Dados salvos; a cópia anterior foi atualizada.' : 'Dados salvos.');
      return true;
    }).catch(error => {
      if (folderHandle) showSelectedFolder('Não foi possível gravar agora; os dados continuam na cópia do navegador. ' + error.message);
      else status('Não foi possível gravar o arquivo. Os dados continuam na cópia do navegador. ' + error.message);
      return false;
    });
    return writeQueue;
  }

  async function chooseDirectory() {
    if (nativeStorageInfo) return changeNativeDirectory();
    if (!window.showDirectoryPicker) {
      showChooseFolder('Este navegador não permite salvar automaticamente numa pasta escolhida. Use Chrome/Edge compatível ou baixe backups JSON.');
      return false;
    }
    try {
      const selected = await window.showDirectoryPicker({ id: 'raiz-local-data', mode: 'readwrite', startIn: 'documents' });
      if (await permission(selected, true) !== 'granted') {
        showChooseFolder('Permissão de gravação não concedida. Os dados permanecem na cópia do navegador.');
        return false;
      }
      const existing = await readDataFile(selected);
      if (existing) {
        const loadExisting = confirm('Já existe raiz-dados.json nesta pasta. OK carrega esse arquivo e substitui os dados abertos no Raiz; Cancelar mantém os dados atuais.');
        if (loadExisting) {
          await storeHandle(selected);
          folderHandle = selected;
          showSelectedFolder('Carregando os dados da pasta…');
          localStorage.setItem(DATA_KEY, JSON.stringify(existing));
          location.reload();
          return true;
        }
        if (!confirm('Deseja substituir raiz-dados.json pelos dados que estão abertos agora? A cópia anterior será guardada como raiz-dados.anterior.json.')) return false;
      }
      await storeHandle(selected);
      folderHandle = selected;
      const current = window.RAIZ_CURRENT_DATA ? window.RAIZ_CURRENT_DATA() : JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
      if (!validSnapshot(current)) throw new Error('Não encontrei dados válidos para salvar.');
      await saveSnapshot(current);
      showSelectedFolder('Uma cópia anterior é mantida após cada gravação.');
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
      if (folderHandle) showSelectedFolder('Não foi possível concluir a conexão. ' + error.message);
      else showChooseFolder('Não foi possível conectar a pasta: ' + error.message);
      return false;
    }
  }

  async function changeNativeDirectory() {
    try {
      const response = await fetch('/api/storage/select', { method: 'POST' });
      if (!response.ok) throw new Error('Não foi possível abrir a seleção de pasta.');
      const selected = await response.json();
      if (selected.cancelled) return false;
      nativeStorageInfo = selected;
      const current = window.RAIZ_CURRENT_DATA ? window.RAIZ_CURRENT_DATA() : JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
      const fileResponse = await fetch('/api/data');
      const existing = fileResponse.ok ? await fileResponse.json() : null;
      if (validSnapshot(existing) && confirm('Esta pasta já contém raiz-dados.json. OK carrega os dados desse arquivo; Cancelar mantém os dados que estão abertos e grava uma cópia nesta pasta.')) {
        localStorage.setItem(DATA_KEY, JSON.stringify(existing));
        if (window.RAIZ_APPLY_FILE_DATA) window.RAIZ_APPLY_FILE_DATA(existing);
      } else if (validSnapshot(current)) {
        await saveSnapshot(current);
      }
      showNativeFolder('O app usa esta pasta automaticamente, sem pedir permissão ao navegador.');
      return true;
    } catch (error) {
      showNativeFolder('Não foi possível trocar a pasta. ' + error.message);
      return false;
    }
  }

  async function loadNativeStorage() {
    if (location.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(location.hostname)) return false;
    try {
      const response = await fetch('/api/storage/status');
      if (!response.ok) return false;
      const info = await response.json();
      if (!info.native || !info.path) return false;
      nativeStorageInfo = info;
      const dataResponse = await fetch('/api/data');
      const snapshot = dataResponse.ok ? await dataResponse.json() : null;
      if (validSnapshot(snapshot)) {
        window.RAIZ_BOOT_DATA = snapshot;
        localStorage.setItem(DATA_KEY, JSON.stringify(snapshot));
      }
      window.RAIZ_FILE_STORAGE = { supported: false, native: true, needsInitialSave: !validSnapshot(snapshot), chooseDirectory: changeNativeDirectory, write: saveSnapshot };
      showNativeFolder(validSnapshot(snapshot) ? 'Dados carregados deste arquivo.' : 'O arquivo será criado ao iniciar.');
      return true;
    } catch {
      return false;
    }
  }

  async function resumeSavedFolder() {
    try {
      if (!folderHandle) return chooseDirectory();
      if (await folderHandle.requestPermission({ mode: 'readwrite' }) !== 'granted') {
        showRememberedFolder('A permissão não foi concedida. Os dados continuam no navegador.');
        return false;
      }
      const snapshot = await readDataFile(folderHandle);
      if (snapshot) {
        localStorage.setItem(DATA_KEY, JSON.stringify(snapshot));
        if (window.RAIZ_APPLY_FILE_DATA) window.RAIZ_APPLY_FILE_DATA(snapshot);
      }
      showSelectedFolder(snapshot ? 'Acesso reativado e dados carregados.' : 'Acesso reativado; o arquivo será criado ao salvar.');
      return true;
    } catch (error) {
      showRememberedFolder('Não consegui reativar o acesso. Use “Trocar pasta” para escolher outra. ' + error.message);
      return false;
    }
  }

  async function loadSavedFolder() {
    if (await loadNativeStorage()) return;
    if (!window.showDirectoryPicker) {
      showChooseFolder('Armazenamento do navegador ativo. Para salvar num arquivo, use Chrome/Edge compatível e escolha uma pasta.');
      return;
    }
    try {
      folderHandle = await readHandle();
      if (!folderHandle) {
        showChooseFolder('Ainda salvando no navegador. Escolha uma pasta para criar o arquivo local do Raiz.');
        return;
      }
      if (await permission(folderHandle, false) !== 'granted') {
        showRememberedFolder('O navegador pede autorização novamente. Toque em “Reativar acesso”; não precisa escolher a pasta outra vez.');
        return;
      }
      const snapshot = await readDataFile(folderHandle);
      if (snapshot) {
        window.RAIZ_BOOT_DATA = snapshot;
        localStorage.setItem(DATA_KEY, JSON.stringify(snapshot));
        showSelectedFolder('Dados carregados do arquivo local.');
      } else {
        showSelectedFolder('O arquivo será criado ao salvar.');
      }
    } catch (error) {
      folderHandle = null;
      showChooseFolder('Não consegui reabrir o arquivo. Escolha a pasta novamente. ' + error.message);
    }
  }

  window.RAIZ_FILE_STORAGE = { supported: !!window.showDirectoryPicker, native: false, chooseDirectory, write: saveSnapshot };
  loadSavedFolder().finally(() => {
    const button = document.querySelector('#chooseDataFolder');
    if (button) button.addEventListener('click', chooseDirectory);
    const resumeButton = document.querySelector('#resumeDataFolder');
    if (resumeButton) resumeButton.addEventListener('click', resumeSavedFolder);
    const changeButton = document.querySelector('#changeDataFolder');
    if (changeButton) changeButton.addEventListener('click', chooseDirectory);
    window.RAIZ_CURRENT_DATA = () => window.RAIZ_GET_DATA ? window.RAIZ_GET_DATA() : JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
    const script = document.createElement('script');
    script.src = 'app.js';
    document.body.appendChild(script);
  });
})();

