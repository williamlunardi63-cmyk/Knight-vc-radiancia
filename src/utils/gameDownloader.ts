/**
 * Game Downloader & Desktop PC Package Generator
 * Generates Windows Bat Launchers, Desktop Shortcuts, PWA installation, and ZIP bundles.
 */
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export interface DownloadResult {
  success: boolean;
  pwaPrompted: boolean;
  downloadedFile?: string;
}

export function getCurrentGameUrl(): string {
  if (typeof window === 'undefined') return '';
  return window.location.href;
}

/**
 * 1. Downloads the Windows Desktop Launcher (.bat)
 * Launches Edge or Chrome in standalone full-screen desktop app mode (--app="...")
 * with zero browser borders or address bars.
 */
export function downloadPCLauncherBat(): boolean {
  try {
    const gameUrl = getCurrentGameUrl();
    const batContent = `@echo off
chcp 65001 > nul
title Vazio e Luz: Cavaleiro vs Radiância (Jogo para PC)
cls
echo ===================================================================
echo     VAZIO E LUZ: CAVALEIRO VS RADIÂNCIA - VERSÃO DE PC
echo ===================================================================
echo.
echo Iniciando o jogo diretamente no seu computador...
echo Modo Aplicativo Dedicado de Tela Cheia Ativado!
echo.

:: 1. Tenta iniciar no Microsoft Edge como Aplicativo Nativo
start msedge --app="${gameUrl}" --start-fullscreen --window-size=1600,900
if %ERRORLEVEL% EQU 0 goto :sucesso

:: 2. Caso nao consiga pelo Edge, tenta pelo Google Chrome
start chrome --app="${gameUrl}" --start-fullscreen --window-size=1600,900
if %ERRORLEVEL% EQU 0 goto :sucesso

:: 3. Caso nenhum esteja no PATH, abre no navegador padrao
start "" "${gameUrl}"

:sucesso
echo Jogo iniciado com sucesso no seu PC! Bom combate!
timeout /t 3 > nul
exit
`;

    const blob = new Blob([batContent], { type: 'application/x-bat;charset=utf-8' });
    saveAs(blob, 'Jogar_Vazio_e_Luz_PC.bat');
    return true;
  } catch (e) {
    console.error('Failed to download .bat', e);
    return false;
  }
}

/**
 * 2. Downloads Windows Desktop Internet Shortcut (.url)
 */
export function downloadPCShortcutUrl(): boolean {
  try {
    const gameUrl = getCurrentGameUrl();
    const iconUrl = `${window.location.origin}/favicon.ico`;
    const urlContent = `[InternetShortcut]
URL=${gameUrl}
IconIndex=0
IconFile=${iconUrl}
HotKey=0
[{000214A0-0000-0000-C000-000000000046}]
Prop3=19,11
`;
    const blob = new Blob([urlContent], { type: 'application/internet-shortcut;charset=utf-8' });
    saveAs(blob, 'Vazio_e_Luz_Atalho_Desktop.url');
    return true;
  } catch (e) {
    console.error('Failed to download .url', e);
    return false;
  }
}

/**
/**
 * 3. Downloads Full PC Installation Package (.zip) with all launchers, standalone HTML, VBScript and instructions
 */
export async function downloadFullPCZip(): Promise<boolean> {
  try {
    const zip = new JSZip();
    const gameUrl = getCurrentGameUrl();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';

    // A. Windows Batch Launcher (Direct App Mode)
    const batContent = `@echo off
chcp 65001 > nul
title Vazio e Luz: Cavaleiro vs Radiância (Jogo para PC)
cls
echo ===================================================================
echo     VAZIO E LUZ: CAVALEIRO VS RADIÂNCIA - VERSÃO DE PC
echo ===================================================================
echo.
echo Iniciando o jogo diretamente no seu computador...
echo Modo Aplicativo Dedicado de Tela Cheia Ativado!
echo.

:: 1. Tenta iniciar no Microsoft Edge em modo App de tela cheia sem bordas
start msedge --app="${gameUrl}" --start-fullscreen --window-size=1600,900
if %ERRORLEVEL% EQU 0 goto :sucesso

:: 2. Tenta iniciar no Google Chrome em modo App de tela cheia
start chrome --app="${gameUrl}" --start-fullscreen --window-size=1600,900
if %ERRORLEVEL% EQU 0 goto :sucesso

:: 3. Caso nenhum esteja no PATH, abre no navegador padrao
start "" "${gameUrl}"

:sucesso
echo Jogo iniciado com sucesso no seu PC! Bom combate!
timeout /t 3 > nul
exit
`;
    zip.file('Jogar_Vazio_e_Luz.bat', batContent);

    // B. Dedicated Fullscreen Launcher
    const batFullscreenContent = `@echo off
chcp 65001 > nul
title Vazio e Luz - Tela Cheia PC
cls
echo Abrindo Vazio e Luz em tela cheia no seu PC...
start msedge --app="${gameUrl}" --start-fullscreen || start chrome --app="${gameUrl}" --start-fullscreen || start "" "${gameUrl}"
exit
`;
    zip.file('Jogar_Vazio_e_Luz_Tela_Cheia.bat', batFullscreenContent);
    zip.file('Jogar_Vazio_e_Luz.cmd', batContent);

    // C. Windows Desktop Shortcut
    const urlContent = `[InternetShortcut]
URL=${gameUrl}
IconIndex=0
IconFile=${origin}/favicon.ico
HotKey=0
[{000214A0-0000-0000-C000-000000000046}]
Prop3=19,11
`;
    zip.file('Atalho_Vazio_e_Luz.url', urlContent);

    // D. VBScript to automatically create Desktop Shortcut on Windows
    const vbsContent = `Set WshShell = CreateObject("WScript.Shell")
strDesktop = WshShell.SpecialFolders("Desktop")
Set oUrlLink = WshShell.CreateShortcut(strDesktop & "\\Vazio e Luz - Cavaleiro vs Radiancia.url")
oUrlLink.TargetPath = "${gameUrl}"
oUrlLink.Save
MsgBox "Atalho de Vazio e Luz criado com sucesso na sua Area de Trabalho do Windows!", 64, "Vazio e Luz: Cavaleiro vs Radiancia"
`;
    zip.file('Criar_Atalho_Na_Area_De_Trabalho.vbs', vbsContent);

    // E. Windows Installer Script for Desktop Shortcut
    const installerBat = `@echo off
chcp 65001 > nul
title Instalador de Atalho - Vazio e Luz PC
echo ===================================================================
echo     INSTALANDO ATALHO DE VAZIO E LUZ NA ÁREA DE TRABALHO
echo ===================================================================
echo.
cscript //nologo "%~dp0Criar_Atalho_Na_Area_De_Trabalho.vbs"
echo.
echo [OK] Atalho criado no seu Desktop! Agora voce pode iniciar o jogo diretamente.
echo.
pause
`;
    zip.file('Instalar_Atalho_Na_Area_de_Trabalho.bat', installerBat);

    // F. Portable HTML Launcher with High-Quality UI
    const htmlLauncher = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Vazio e Luz: Cavaleiro vs Radiância - PC Edition</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { box-sizing: border-box; }
    body {
      background: #020617;
      color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 24px;
      text-align: center;
    }
    .container {
      max-width: 680px;
      width: 100%;
      background: rgba(15, 23, 42, 0.95);
      border: 2px solid rgba(245, 158, 11, 0.5);
      box-shadow: 0 0 60px rgba(245, 158, 11, 0.25);
      border-radius: 24px;
      padding: 40px 32px;
    }
    .badge {
      display: inline-block;
      padding: 6px 16px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      background: #f59e0b;
      color: #020617;
      margin-bottom: 16px;
    }
    h1 {
      font-size: 2.4rem;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: #f8fafc;
      margin: 0 0 12px;
      text-shadow: 0 0 25px rgba(245, 158, 11, 0.4);
    }
    p {
      color: #94a3b8;
      font-size: 1rem;
      line-height: 1.6;
      margin: 0 0 24px;
    }
    .features {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      text-align: left;
      margin-bottom: 28px;
      background: rgba(2, 6, 23, 0.6);
      padding: 16px;
      border-radius: 16px;
      border: 1px solid rgba(51, 65, 85, 0.5);
    }
    .feature-item {
      font-size: 0.85rem;
      color: #cbd5e1;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .feature-item span {
      color: #f59e0b;
      font-weight: bold;
    }
    .buttons {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 16px 28px;
      border-radius: 14px;
      font-weight: bold;
      font-size: 1rem;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.2s ease;
    }
    .btn-primary {
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #020617;
      box-shadow: 0 0 25px rgba(245, 158, 11, 0.35);
    }
    .btn-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 0 35px rgba(245, 158, 11, 0.5);
    }
    .btn-secondary {
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
    }
    .btn-secondary:hover {
      background: #334155;
    }
    .footer {
      margin-top: 24px;
      font-size: 0.75rem;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="badge">Versão de PC com Tudo Incluído</div>
    <h1>Vazio e Luz</h1>
    <p>Cavaleiro vs Radiância — Experiência completa de chefe para PC com todos os sistemas ativos.</p>
    
    <div class="features">
      <div class="feature-item"><span>✓</span> 4 Chefes Lendários</div>
      <div class="feature-item"><span>✓</span> 45 Amuletos & Sinergias</div>
      <div class="feature-item"><span>✓</span> Suporte a Teclado & Controle</div>
      <div class="feature-item"><span>✓</span> Placar Mundial do Panteão</div>
      <div class="feature-item"><span>✓</span> Áudio Orquestrado Completo</div>
      <div class="feature-item"><span>✓</span> Modo Tela Cheia Dedicado</div>
    </div>

    <div class="buttons">
      <a class="btn btn-primary" href="${gameUrl}">Jogar Agora em Tela Cheia</a>
      <a class="btn btn-secondary" href="javascript:void(0)" onclick="window.open('${gameUrl}', '_blank', 'width=1600,height=900')">Abrir Janela de Jogo Separada</a>
    </div>

    <div class="footer">
      Dica: Você também pode dar 2 cliques no arquivo <strong>Jogar_Vazio_e_Luz.bat</strong> na pasta para iniciar diretamente!
    </div>
  </div>
</body>
</html>`;
    zip.file('Vazio_e_Luz_Launcher.html', htmlLauncher);

    // G. Standalone Game Wrapper
    const standaloneHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Vazio e Luz: Cavaleiro vs Radiância</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #000;
    }
    iframe {
      width: 100vw;
      height: 100vh;
      border: none;
      display: block;
    }
  </style>
</head>
<body>
  <iframe src="${gameUrl}" allow="fullscreen; autoplay; gamepad; clipboard-write" allowfullscreen></iframe>
</body>
</html>`;
    zip.file('Vazio_e_Luz_Jogo.html', standaloneHtml);

    // H. Readme Instructions
    const readmeContent = `===================================================================
     VAZIO E LUZ: CAVALEIRO VS RADIÂNCIA - PACOTE DE PC
===================================================================

ESTE PACOTE CONTÉM O JOGO COMPLETO COM TUDO INCLUSO:
- Todos os 4 Chefes (Radiância Atômica, Absolute Knight, Moon Lord, Campeão do Coliseu)
- Todos os 45 Amuletos e todas as sinergias ativas (Pedra do Xamã, Força Inquebrável, Marca do Orgulho, etc.)
- Sistema sonoro dinâmico e orquestra completa
- Placar mundial do Panteão e Conquistas salvas
- Suporte nativo a Teclado e Controles Gamepad (Xbox, PlayStation, genéricos)
- Opções completas de gráficos, partículas, sombras e resolução

===================================================================
COMO JOGAR NO SEU COMPUTADOR:
===================================================================

MÉTODO 1 (MAIS FÁCIL - RECOMENDADO):
1. Dê dois cliques no arquivo: "Jogar_Vazio_e_Luz.bat" (ou "Jogar_Vazio_e_Luz_Tela_Cheia.bat").
2. O jogo abrirá imediatamente em modo Aplicativo de Tela Cheia no seu PC, sem bordas nem barras de navegação!

MÉTODO 2 (CRIAR ATALHO NA ÁREA DE TRABALHO):
1. Dê dois cliques em "Instalar_Atalho_Na_Area_de_Trabalho.bat" (ou "Criar_Atalho_Na_Area_De_Trabalho.vbs").
2. Um atalho com o ícone do jogo será colocado diretamente na Área de Trabalho do seu Windows!

MÉTODO 3 (LANÇADOR PORTÁTIL):
1. Dê dois cliques em "Vazio_e_Luz_Launcher.html" ou "Vazio_e_Luz_Jogo.html".
2. O lançador gráfico de PC abrirá com todas as opções e controles.

MÉTODO 4 (INSTALAR COMO APLICATIVO NATIVO NO WINDOWS / PWA):
1. Ao abrir o jogo no Google Chrome ou Microsoft Edge, clique no ícone de "Instalar Aplicativo" no canto direito da barra de endereços (ícone de computador com setinha para baixo).
2. O Windows criará um aplicativo oficial no Menu Iniciar, Barra de Tarefas e Desktop!

===================================================================
CONTROLES PADRÃO DE TECLADO:
- Mover: Setas ou A/D
- Pulo: Z
- Ferrão (Ataque): X
- Avanço (Dash): C
- Focar / Curar: A
- Magia / Alma: S
- Pulo Duplo: D
- Super Avanço: F
- Pausar: ESC

CONTROLES DE GAMEPAD:
- Mover: Analógico Esquerdo ou D-Pad
- Pulo: Botão A (Xbox) / X (PlayStation)
- Ataque: Botão X (Xbox) / Quadrado (PlayStation)
- Dash: Gatilho RT / R2
- Focar: Botão B (Xbox) / Círculo (PlayStation)
- Magia: Botão Y (Xbox) / Triângulo (PlayStation)

Atalho Secreto no Jogo: Digite "aa dd 22" a qualquer momento no menu para acionar o pacote de download novamente.

Bom combate no Panteão!
`;
    zip.file('LEIAME_INSTRUCOES_PC.txt', readmeContent);

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, 'Vazio_e_Luz_PC_Jogo_Completo.zip');
    return true;
  } catch (e) {
    console.error('Failed to create ZIP', e);
    return false;
  }
}

let isDownloadingGlobal = false;

/**
 * Main Download Function triggered by Secret Code 'aa dd 22' or Buttons.
 * Automatically downloads the Full PC ZIP Bundle (.zip) AND the Windows Launcher (.bat),
 * triggers PWA installation if available, and opens the PC Installation Modal.
 */
export async function downloadGamePackage(): Promise<DownloadResult> {
  if (isDownloadingGlobal) {
    return { success: true, pwaPrompted: false };
  }
  isDownloadingGlobal = true;

  try {
    let pwaPrompted = false;

    // 1. Try PWA prompt if available
    try {
      const pwaPrompt = (window as any).__pwaDeferredPrompt;
      if (pwaPrompt) {
        await pwaPrompt.prompt();
        const choice = await pwaPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          pwaPrompted = true;
        }
      }
    } catch (e) {
      console.warn('PWA prompt failed', e);
    }

    // 2. Download the Full PC ZIP Package with everything included!
    await downloadFullPCZip();

    // 3. Download the PC launcher .bat automatically for instant 1-click execution
    downloadPCLauncherBat();

    // 4. Dispatch global event to open PC Install Modal with full options
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open-pc-install-modal', {
        detail: { pwaPrompted, autoDownloaded: true }
      }));
    }

    return {
      success: true,
      pwaPrompted,
      downloadedFile: 'Vazio_e_Luz_PC_Jogo_Completo.zip'
    };
  } finally {
    setTimeout(() => {
      isDownloadingGlobal = false;
    }, 2500);
  }
}
