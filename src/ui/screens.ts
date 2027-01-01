import { APP_ICON_DATA_URL } from '../assets/appIcon';
import { getAllFighters, getFighterById, getFightersByUniverse } from '../data/fighters';
import { getStageById, STAGES } from '../data/stages';
import { audioEngine } from '../engine/audio';
import type { MatchResultSummary } from '../engine/combat';
import { DEFAULT_SETTINGS, UNIVERSE_META } from '../engine/constants';
import {
  getNextPlayableMatch,
  getRoundLabel,
  simulateRemainingAIMatchesInRound,
} from '../modes/tournament';
import { getFighterPortraitUrl } from '../renderer/portraitRenderer';
import type { AIPersonality, FighterDefinition, UniverseId } from '../types/combat';
import type {
  ArcadeState,
  DifficultyLevel,
  GameMode,
  GameSettings,
  KeyBindings,
  MatchRules,
  PlayerProgression,
  TournamentMatch,
  TournamentState,
} from '../types/modes';

function statBar(label: string, value: number): string {
  return `
    <div class="stat-row">
      <span>${label}</span>
      <div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${value * 10}%"></div></div>
      <span style="width:20px;text-align:right">${value}</span>
    </div>
  `;
}

export function renderTitleScreen(
  root: HTMLElement,
  onStart: () => void
): void {
  const featured = [
    'greko',
    'vance',
    'batman',
    'superman',
    'gordon-freeman',
    'bacteria',
    'rosalia',
    'clawd',
    'freddy-fazbear',
    'springtrap',
    'jean-grey',
    'goku',
  ].map(getFighterById);
  const totalFighters = getAllFighters().length;
  const totalUniverses = Object.keys(UNIVERSE_META).length;
  root.innerHTML = `
    <div class="screen title-screen">
      <div class="title-icon-wrap">
        <img class="app-icon-badge" src="${APP_ICON_DATA_URL}" alt="Multiverse Clash" />
      </div>
      <div class="title-kicker">AAA CROSSOVER 2.5D FIGHTING GAME · ${totalUniverses} UNIVERSOS · ${totalFighters} LUCHADORES · ${STAGES.length} ESCENARIOS</div>
      <h1 class="title-logo">MULTIVERSE <br/>CLASH</h1>
      <p class="title-sub">
        Combates reales a 60 FPS con combos terrestres y aéreos, parries perfectos, rebotes de muro,
        escenarios interactivos, modo Torneo 8/16/32, Arcade y Entrenamiento con hitboxes.
      </p>
      <div class="title-clash-preview">
        ${featured
          .map(
            (f) => `
          <div class="preview-chip">
            <img src="${getFighterPortraitUrl(f)}" alt="${f.name}"/>
            <span>${f.shortName}</span>
          </div>`
          )
          .join('')}
      </div>
      <button class="btn btn-primary btn-lg" id="btn-start-game">ENTRAR AL MULTIVERSO</button>
      <p style="margin-top:16px;font-size:12px;color:var(--muted)">
        Teclado 1P/2P + soporte para Gamepad · Audio Web sintetizado en tiempo real
      </p>
    </div>
  `;
  root.querySelector('#btn-start-game')?.addEventListener('click', () => {
    audioEngine.unlock();
    audioEngine.playSfx('uiConfirm');
    onStart();
  });
}

export function renderMainMenu(
  root: HTMLElement,
  prog: PlayerProgression,
  handlers: {
    onPlayVersus: (mode: GameMode) => void;
    onTournament: () => void;
    onArcade: () => void;
    onTraining: () => void;
    onGallery: () => void;
    onSettings: () => void;
    onLock?: () => void;
  }
): void {
  const totalFighters = getAllFighters().length;
  const totalUniverses = Object.keys(UNIVERSE_META).length;
  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">MULTIVERSE <span>CLASH</span></div>
        <div class="topbar-meta">
          <span>Victorias: <strong style="color:var(--green)">${prog.wins}</strong></span>
          <span>Torneos: <strong style="color:var(--gold)">${prog.tournamentsWon}</strong></span>
          <span>Mejor Combo: <strong style="color:var(--cyan)">${prog.bestCombo}</strong></span>
          <button class="btn btn-sm" id="mm-lock" title="Bloquear con PIN">🔒 Bloquear</button>
        </div>
      </div>
      <div class="menu-grid">
        <button class="menu-card featured" id="mm-versus-ai">
          <span class="menu-card-badge">1P vs IA Contextual</span>
          <h2>MODO PELEA · VS IA</h2>
          <p>Enfrenta a cualquier personaje de los ${totalUniverses} universos en ${STAGES.length} escenarios interactivos con reglas personalizables.</p>
        </button>

        <button class="menu-card" id="mm-versus-p2">
          <span class="menu-card-badge">2 Jugadores Local</span>
          <h2>VERSUS LOCAL (1P vs 2P)</h2>
          <p>Dos jugadores en el mismo teclado o con mandos. Combos, parries, agarres y Ultimates cinematográficos.</p>
        </button>

        <button class="menu-card" id="mm-team">
          <span class="menu-card-badge">3 vs 3 Eliminación</span>
          <h2>COMBATE POR EQUIPOS</h2>
          <p>Arma un escuadrón crossover de 3 luchadores (ej. Greko, Goku y Spider-Man) contra otro trío multiversal.</p>
        </button>

        <button class="menu-card featured" id="mm-tournament">
          <span class="menu-card-badge">8 / 16 / 32 Participantes</span>
          <h2>MODO TORNEO</h2>
          <p>Eliminación directa con llaves visuales completas, rival de final personalizable, combates en vivo o simulados y estadísticas.</p>
        </button>

        <button class="menu-card" id="mm-arcade">
          <span class="menu-card-badge">Historia Individual</span>
          <h2>MODO ARCADE</h2>
          <p>Ruta narrativa de 5 combates por personaje con rivales especiales, diálogos, jefe final y cierre único.</p>
        </button>

        <button class="menu-card" id="mm-training">
          <span class="menu-card-badge">Laboratorio Pro</span>
          <h2>MODO ENTRENAMIENTO</h2>
          <p>Practica combos con visualización real de hitboxes, frame data, historial de entradas y muñeco configurable.</p>
        </button>

        <button class="menu-card" id="mm-gallery">
          <span class="menu-card-badge">${totalFighters} Luchadores</span>
          <h2>GALERÍA Y ESTADÍSTICAS</h2>
          <p>Explora todos los personajes, su historia, lista completa de movimientos y tu historial competitivo.</p>
        </button>

        <button class="menu-card" id="mm-settings">
          <span class="menu-card-badge">Audio y Controles</span>
          <h2>CONFIGURACIÓN</h2>
          <p>Ajusta música, efectos, vibración de cámara y reasigna todas las teclas de Jugador 1 y Jugador 2.</p>
        </button>
      </div>
    </div>
  `;

  const bind = (id: string, fn: () => void) => {
    root.querySelector(id)?.addEventListener('click', () => {
      audioEngine.playSfx('uiClick');
      fn();
    });
  };
  bind('#mm-versus-ai', () => handlers.onPlayVersus('versus_ai'));
  bind('#mm-versus-p2', () => handlers.onPlayVersus('versus_p2'));
  bind('#mm-team', () => handlers.onPlayVersus('team_battle'));
  bind('#mm-tournament', handlers.onTournament);
  bind('#mm-arcade', handlers.onArcade);
  bind('#mm-training', handlers.onTraining);
  bind('#mm-gallery', handlers.onGallery);
  bind('#mm-settings', handlers.onSettings);
  if (handlers.onLock) {
    bind('#mm-lock', handlers.onLock);
  }
}

export interface CharacterSelectState {
  mode: GameMode;
  p1Id: string;
  p2Id: string;
  p1Team: string[];
  p2Team: string[];
  activeSlot: 0 | 1;
  universeFilter: UniverseId | 'all';
  rules: MatchRules;
}

export function renderCharacterSelect(
  root: HTMLElement,
  state: CharacterSelectState,
  onChange: () => void,
  onNext: () => void,
  onBack: () => void
): void {
  const isSinglePicker = state.mode === 'arcade';
  const isTeam = state.mode === 'team_battle';
  const fighters = getFightersByUniverse(state.universeFilter);
  const p1 = getFighterById(state.p1Id);
  const p2 = getFighterById(state.p2Id);

  const universeKeys: Array<UniverseId | 'all'> = [
    'all',
    'notakuna',
    'dc',
    'valve',
    'backrooms',
    'claude',
    'fnaf',
    'marvel',
    'incredibles',
    'toystory',
    'squidgame',
    'dragonball',
    'mario',
    'sonic',
    'gta',
    'cars',
    'strangerthings',
    'gumball',
    'adventuretime',
    '31minutos',
    'culture',
  ];

  const renderPanel = (f: FighterDefinition, slot: 0 | 1) => `
    <div class="fighter-preview-panel ${slot === 0 ? 'p1' : 'p2'}">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="color:${slot === 0 ? 'var(--cyan)' : 'var(--red)'};font-size:12px;">
          ${slot === 0 ? 'JUGADOR 1' : state.mode === 'versus_p2' ? 'JUGADOR 2' : 'RIVAL / IA'}
        </strong>
        <span style="font-size:10px;color:var(--muted)">${f.universeLabel}</span>
      </div>
      <img class="portrait-hero" src="${getFighterPortraitUrl(f)}" alt="${f.name}" />
      <div>
        <h3 style="font-size:18px;font-weight:900;font-style:italic">${f.name}</h3>
        <div style="font-size:11px;color:var(--gold);margin-bottom:4px">${f.title}</div>
        <p style="font-size:11px;color:var(--muted);line-height:1.35">${f.bio}</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:5px;margin-top:4px;">
        ${statBar('PODER', f.stats.powerRating)}
        ${statBar('VELOCIDAD', f.stats.speedRating)}
        ${statBar('ALCANCE', f.stats.rangeRating)}
        ${statBar('DEFENSA', f.stats.defenseRating)}
        ${statBar('TÉCNICA', f.stats.techniqueRating)}
      </div>
      <div style="font-size:11px;border-top:1px solid var(--border);padding-top:8px;">
        <div style="color:var(--gold);font-weight:800">ULTIMATE: ${f.moves.ultimate.name}</div>
        <div style="color:var(--muted);margin-top:2px">Especiales: ${f.moves.specialNeutral.name}, ${f.moves.specialForward.name}</div>
      </div>
      ${
        isTeam
          ? `<div style="border-top:1px solid var(--border);padding-top:8px;">
               <div style="font-size:10px;color:var(--muted);margin-bottom:4px">EQUIPO (${(slot === 0 ? state.p1Team : state.p2Team).length}/3):</div>
               <div class="team-strip">
                 ${(slot === 0 ? state.p1Team : state.p2Team)
                   .map((id) => `<span class="team-chip">${getFighterById(id).shortName}</span>`)
                   .join('')}
               </div>
             </div>`
          : ''
      }
    </div>
  `;

  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">SELECCIÓN DE <span>LUCHADORES</span></div>
        <div class="topbar-meta">
          ${
            !isSinglePicker
              ? `<button class="btn btn-sm ${state.activeSlot === 0 ? 'btn-cyan' : ''}" id="cs-slot-p1">Editando P1</button>
                 <button class="btn btn-sm ${state.activeSlot === 1 ? 'btn-primary' : ''}" id="cs-slot-p2">Editando P2/IA</button>`
              : '<span>Elige tu luchador para Modo Arcade</span>'
          }
          <button class="btn btn-sm" id="cs-random">Aleatorio</button>
          <button class="btn btn-sm" id="cs-back">Volver</button>
        </div>
      </div>

      <div class="select-layout" style="${isSinglePicker ? 'grid-template-columns: 310px 1fr;' : ''}">
        ${renderPanel(p1, 0)}

        <div class="roster-center">
          <div class="filter-strip">
            ${universeKeys
              .map(
                (u) => `
              <button class="filter-pill ${state.universeFilter === u ? 'active' : ''}" data-uni="${u}">
                ${u === 'all' ? `Todos (${getAllFighters().length})` : UNIVERSE_META[u]?.short ?? u}
              </button>`
              )
              .join('')}
          </div>
          <div class="roster-grid">
            ${fighters
              .map((f) => {
                const isP1 = isTeam ? state.p1Team.includes(f.id) : state.p1Id === f.id;
                const isP2 = !isSinglePicker && (isTeam ? state.p2Team.includes(f.id) : state.p2Id === f.id);
                return `
                  <button class="roster-card ${isP1 ? 'selected-p1' : ''} ${isP2 ? 'selected-p2' : ''}" data-fid="${f.id}">
                    ${isP1 ? '<span class="slot-badge">P1</span>' : ''}
                    ${isP2 ? '<span class="slot-badge p2">P2</span>' : ''}
                    <img src="${getFighterPortraitUrl(f)}" alt="${f.name}" />
                    <div class="roster-card-name">${f.shortName}</div>
                    <div class="roster-card-uni">${UNIVERSE_META[f.universe]?.short ?? f.universe}</div>
                  </button>`;
              })
              .join('')}
          </div>
        </div>

        ${isSinglePicker ? '' : renderPanel(p2, 1)}
      </div>

      <div class="rules-bar">
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
          <div class="rule-group">
            <span>Rondas:</span>
            <select id="rule-rounds">
              <option value="1" ${state.rules.roundsToWin === 1 ? 'selected' : ''}>Al mejor de 1</option>
              <option value="2" ${state.rules.roundsToWin === 2 ? 'selected' : ''}>Al mejor de 3</option>
              <option value="3" ${state.rules.roundsToWin === 3 ? 'selected' : ''}>Al mejor de 5</option>
            </select>
          </div>
          <div class="rule-group">
            <span>Tiempo:</span>
            <select id="rule-time">
              <option value="60" ${state.rules.roundTimeSeconds === 60 ? 'selected' : ''}>60s</option>
              <option value="99" ${state.rules.roundTimeSeconds === 99 ? 'selected' : ''}>99s</option>
              <option value="0" ${state.rules.roundTimeSeconds === 0 ? 'selected' : ''}>Infinito</option>
            </select>
          </div>
          <div class="rule-group">
            <span>Dificultad IA:</span>
            <select id="rule-diff">
              <option value="facil" ${state.rules.difficulty === 'facil' ? 'selected' : ''}>Fácil</option>
              <option value="normal" ${state.rules.difficulty === 'normal' ? 'selected' : ''}>Normal</option>
              <option value="dificil" ${state.rules.difficulty === 'dificil' ? 'selected' : ''}>Difícil</option>
              <option value="competitivo" ${state.rules.difficulty === 'competitivo' ? 'selected' : ''}>Competitivo</option>
            </select>
          </div>
          <div class="rule-group">
            <span>Estilo IA:</span>
            <select id="rule-ai-style">
              <option value="auto" ${state.rules.aiPersonality === 'auto' ? 'selected' : ''}>Propio del Luchador</option>
              <option value="agresiva" ${state.rules.aiPersonality === 'agresiva' ? 'selected' : ''}>Agresiva</option>
              <option value="defensiva" ${state.rules.aiPersonality === 'defensiva' ? 'selected' : ''}>Defensiva</option>
              <option value="equilibrada" ${state.rules.aiPersonality === 'equilibrada' ? 'selected' : ''}>Equilibrada</option>
              <option value="competitiva" ${state.rules.aiPersonality === 'competitiva' ? 'selected' : ''}>Competitiva</option>
            </select>
          </div>
          <label class="rule-group" style="cursor:pointer;">
            <input type="checkbox" id="rule-hazards" ${state.rules.stageHazards ? 'checked' : ''} />
            <span>Interacciones de Escenario</span>
          </label>
        </div>
        <button class="btn btn-primary" id="cs-next">
          ${isSinglePicker ? 'COMENZAR ARCADE →' : 'ELEGIR ESCENARIO →'}
        </button>
      </div>
    </div>
  `;

  root.querySelector('#cs-back')?.addEventListener('click', onBack);
  root.querySelector('#cs-slot-p1')?.addEventListener('click', () => {
    state.activeSlot = 0;
    onChange();
  });
  root.querySelector('#cs-slot-p2')?.addEventListener('click', () => {
    state.activeSlot = 1;
    onChange();
  });
  root.querySelector('#cs-random')?.addEventListener('click', () => {
    const all = getAllFighters();
    const pick = all[Math.floor(Math.random() * all.length)].id;
    if (state.activeSlot === 0 || isSinglePicker) {
      state.p1Id = pick;
      if (isTeam) {
        state.p1Team = [pick, all[(Math.floor(Math.random() * all.length))].id, all[(Math.floor(Math.random() * all.length))].id];
      }
    } else {
      state.p2Id = pick;
      if (isTeam) {
        state.p2Team = [pick, all[(Math.floor(Math.random() * all.length))].id, all[(Math.floor(Math.random() * all.length))].id];
      }
    }
    audioEngine.playSfx('uiClick');
    onChange();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-uni]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.universeFilter = btn.dataset.uni as UniverseId | 'all';
      onChange();
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-fid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fid = btn.dataset.fid!;
      audioEngine.playSfx('uiClick');
      if (state.activeSlot === 0 || isSinglePicker) {
        state.p1Id = fid;
        if (isTeam) {
          if (state.p1Team.length >= 3) state.p1Team = [fid];
          else if (!state.p1Team.includes(fid)) state.p1Team.push(fid);
        }
      } else {
        state.p2Id = fid;
        if (isTeam) {
          if (state.p2Team.length >= 3) state.p2Team = [fid];
          else if (!state.p2Team.includes(fid)) state.p2Team.push(fid);
        }
      }
      onChange();
    });
  });

  root.querySelector('#rule-rounds')?.addEventListener('change', (e) => {
    state.rules.roundsToWin = Number((e.target as HTMLSelectElement).value) as 1 | 2 | 3;
  });
  root.querySelector('#rule-time')?.addEventListener('change', (e) => {
    state.rules.roundTimeSeconds = Number((e.target as HTMLSelectElement).value) as 60 | 99 | 0;
  });
  root.querySelector('#rule-diff')?.addEventListener('change', (e) => {
    state.rules.difficulty = (e.target as HTMLSelectElement).value as DifficultyLevel;
  });
  root.querySelector('#rule-ai-style')?.addEventListener('change', (e) => {
    state.rules.aiPersonality = (e.target as HTMLSelectElement).value as AIPersonality | 'auto';
  });
  root.querySelector('#rule-hazards')?.addEventListener('change', (e) => {
    state.rules.stageHazards = (e.target as HTMLInputElement).checked;
  });

  root.querySelector('#cs-next')?.addEventListener('click', () => {
    audioEngine.playSfx('uiConfirm');
    onNext();
  });
}

export function renderStageSelect(
  root: HTMLElement,
  selectedStageId: string,
  onSelect: (id: string) => void,
  onFight: () => void,
  onBack: () => void
): void {
  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">SELECCIÓN DE <span>ESCENARIO</span></div>
        <div class="topbar-meta">
          <button class="btn btn-sm" id="st-random">Escenario Aleatorio</button>
          <button class="btn btn-sm" id="st-back">Volver</button>
        </div>
      </div>
      <div class="stage-grid">
        ${STAGES.map(
          (s) => `
          <button class="stage-card ${s.id === selectedStageId ? 'selected' : ''}" data-sid="${s.id}">
            <div class="stage-swatch" style="background:linear-gradient(180deg, ${s.skyTop} 0%, ${s.skyBottom} 68%, ${s.floorPrimary} 100%);">
              <span class="menu-card-badge" style="background:rgba(0,0,0,0.65);color:${s.accentColor}">${s.universeLabel}</span>
            </div>
            <div class="stage-card-body">
              <h3>${s.name}</h3>
              <p>${s.description}</p>
              <div style="font-size:10px;color:var(--gold);margin-top:4px;font-weight:700">⚡ ${s.hazardName}</div>
            </div>
          </button>`
        ).join('')}
      </div>
      <div class="rules-bar">
        <div style="font-size:13px;">
          Escenario actual: <strong style="color:var(--gold)">${getStageById(selectedStageId).name}</strong>
        </div>
        <button class="btn btn-primary btn-lg" id="st-fight">¡A PELEAR!</button>
      </div>
    </div>
  `;

  root.querySelector('#st-back')?.addEventListener('click', onBack);
  root.querySelector('#st-random')?.addEventListener('click', () => {
    const rnd = STAGES[Math.floor(Math.random() * STAGES.length)].id;
    audioEngine.playSfx('uiClick');
    onSelect(rnd);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-sid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioEngine.playSfx('uiClick');
      onSelect(btn.dataset.sid!);
    });
  });
  root.querySelector('#st-fight')?.addEventListener('click', () => {
    audioEngine.playSfx('uiConfirm');
    onFight();
  });
}

export function renderVsScreen(
  root: HTMLElement,
  p1Id: string,
  p2Id: string,
  stageId: string,
  subtitle: string,
  onContinue: () => void
): void {
  const f1 = getFighterById(p1Id);
  const f2 = getFighterById(p2Id);
  const st = getStageById(stageId);

  const banter =
    f1.rivalId === f2.id
      ? `${f1.shortName}: ${f1.rivalBanter}`
      : `${f1.shortName}: ${f1.introLine}`;

  root.innerHTML = `
    <div class="screen vs-screen">
      <div class="title-kicker">${subtitle} · ${st.name.toUpperCase()}</div>
      <div class="vs-split">
        <div class="vs-fighter p1">
          <img src="${getFighterPortraitUrl(f1)}" alt="${f1.name}" />
          <h2 style="font-size:26px;font-weight:900;font-style:italic">${f1.name}</h2>
          <div style="color:var(--cyan);font-size:12px;font-weight:800">${f1.universeLabel}</div>
          <p style="font-size:12px;color:var(--muted)">${f1.introLine}</p>
        </div>
        <div class="vs-emblem">VS</div>
        <div class="vs-fighter p2">
          <img src="${getFighterPortraitUrl(f2)}" alt="${f2.name}" />
          <h2 style="font-size:26px;font-weight:900;font-style:italic">${f2.name}</h2>
          <div style="color:var(--red);font-size:12px;font-weight:800">${f2.universeLabel}</div>
          <p style="font-size:12px;color:var(--muted)">${f2.introLine}</p>
        </div>
      </div>
      <div style="font-size:13px;color:var(--gold);max-width:720px;text-align:center">${banter}</div>
      <button class="btn btn-primary btn-lg" id="vs-go">INICIAR COMBATE</button>
    </div>
  `;

  let done = false;
  const proceed = () => {
    if (done) return;
    done = true;
    onContinue();
  };
  root.querySelector('#vs-go')?.addEventListener('click', proceed);
  window.setTimeout(proceed, 2200);
}

export function renderTournamentSetup(
  root: HTMLElement,
  onCreate: (size: 8 | 16 | 32, fighterId: string, diff: DifficultyLevel, rivalFinalId: string) => void,
  onBack: () => void
): void {
  const fighters = getAllFighters();
  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">CONFIGURAR <span>TORNEO MULTIVERSAL</span></div>
        <button class="btn btn-sm" id="ts-back">Volver</button>
      </div>
      <div class="scroll-body">
        <div class="settings-grid">
          <div class="settings-card">
            <h3 style="color:var(--gold)">Formato del Torneo</h3>
            <label class="key-row"><span>Participantes:</span>
              <select id="ts-size" style="background:var(--bg-2);padding:8px 12px;border-radius:8px;border:1px solid var(--border)">
                <option value="8">8 Participantes (Cuartos → Semis → Final)</option>
                <option value="16">16 Participantes (Octavos → Final)</option>
                <option value="32">32 Participantes (Torneo Masivo)</option>
              </select>
            </label>
            <label class="key-row"><span>Tu Luchador:</span>
              <select id="ts-fighter" style="background:var(--bg-2);padding:8px 12px;border-radius:8px;border:1px solid var(--border)">
                ${fighters.map((f) => `<option value="${f.id}" ${f.id === 'jean-grey' ? 'selected' : ''}>${f.name} (${f.universeLabel})</option>`).join('')}
              </select>
            </label>
            <label class="key-row"><span>Dificultad IA:</span>
              <select id="ts-diff" style="background:var(--bg-2);padding:8px 12px;border-radius:8px;border:1px solid var(--border)">
                <option value="facil">Fácil</option>
                <option value="normal" selected>Normal</option>
                <option value="dificil">Difícil</option>
                <option value="competitivo">Competitivo</option>
              </select>
            </label>
            <label class="key-row"><span>Cabeza de Serie (Otra Llave):</span>
              <select id="ts-rival" style="background:var(--bg-2);padding:8px 12px;border-radius:8px;border:1px solid var(--border)">
                <option value="random">Aleatorio Multiversal</option>
                <option value="tulio-trivino" selected>Tulio Triviño (31 Minutos)</option>
                <option value="goku">Goku (Dragon Ball)</option>
                <option value="doctor-doom">Doctor Doom (Marvel)</option>
                <option value="shadow">Shadow (Sonic)</option>
                <option value="greko">Greko (Notakuna)</option>
                <option value="vance">Vance (Notakuna)</option>
                <option value="batman">Batman (DC)</option>
                <option value="superman">Superman (DC)</option>
                <option value="gordon-freeman">Gordon Freeman (Valve)</option>
                <option value="bacteria">Bacteria (The Backrooms)</option>
                <option value="rosalia">Rosalía (MOTOMAMI)</option>
                <option value="clawd">Claude / Clawd (✳)</option>
                <option value="freddy-fazbear">Freddy Fazbear (FNAF)</option>
                <option value="springtrap">Springtrap (FNAF)</option>
                <option value="mr-incredible">Mr. Increíble (Los Increíbles)</option>
                <option value="buzz-lightyear">Buzz Lightyear (Toy Story)</option>
                <option value="player-456">Jugador 456 (Squid Game)</option>
                <option value="tyler-the-creator">Tyler, The Creator (Música)</option>
                <option value="cj">CJ (GTA San Andreas)</option>
              </select>
            </label>
            <button class="btn btn-gold btn-lg" id="ts-start" style="margin-top:8px">GENERAR LLAVES DEL TORNEO</button>
          </div>
          <div class="settings-card">
            <h3 style="color:var(--cyan)">Reglas del Torneo</h3>
            <p style="font-size:13px;color:var(--muted);line-height:1.6">
              • Eliminación directa con llaves visuales completas.<br/>
              • Juega todos tus combates en vivo con presentación especial de <strong>Gran Final</strong>.<br/>
              • Puedes simular instantáneamente los combates IA vs IA de cada ronda o ver cualquiera en vivo.<br/>
              • Si eliges un Cabeza de Serie (ej. Tulio Triviño), se siembra en el extremo opuesto del cuadro para cruzarse en la Gran Final.
            </p>
          </div>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#ts-back')?.addEventListener('click', onBack);
  root.querySelector('#ts-start')?.addEventListener('click', () => {
    const size = Number((root.querySelector('#ts-size') as HTMLSelectElement).value) as 8 | 16 | 32;
    const fighterId = (root.querySelector('#ts-fighter') as HTMLSelectElement).value;
    const diff = (root.querySelector('#ts-diff') as HTMLSelectElement).value as DifficultyLevel;
    const rival = (root.querySelector('#ts-rival') as HTMLSelectElement).value;
    audioEngine.playSfx('uiConfirm');
    onCreate(size, fighterId, diff, rival);
  });
}

export function renderTournamentBracket(
  root: HTMLElement,
  state: TournamentState,
  handlers: {
    onPlayMatch: (match: TournamentMatch, aiVsAi: boolean) => void;
    onSimRound: () => void;
    onNewTournament: () => void;
    onBack: () => void;
  }
): void {
  const nextMatch = getNextPlayableMatch(state);
  const champ = state.championId ? getFighterById(state.championId) : null;

  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">TORNEO <span>${state.size} PARTICIPANTES</span></div>
        <div class="topbar-meta">
          <span>Daño Total: <strong style="color:var(--gold)">${state.stats.totalDamage}</strong></span>
          <span>Combo Máx: <strong style="color:var(--cyan)">${state.stats.highestCombo}</strong></span>
          <span>Parries: <strong style="color:var(--green)">${state.stats.totalParries}</strong></span>
          <button class="btn btn-sm" id="tb-new">Nuevo Torneo</button>
          <button class="btn btn-sm" id="tb-back">Menú</button>
        </div>
      </div>

      ${
        champ
          ? `<div style="padding:18px 24px;background:linear-gradient(90deg,rgba(255,214,0,0.2),rgba(255,46,85,0.2));border-bottom:2px solid var(--gold);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;">
               <div style="display:flex;align-items:center;gap:14px;">
                 <img src="${getFighterPortraitUrl(champ)}" style="width:64px;height:64px;border-radius:12px;border:3px solid var(--gold);object-fit:cover"/>
                 <div>
                   <div style="color:var(--gold);font-weight:900;font-size:12px;letter-spacing:0.12em">🏆 CAMPEÓN DEL MULTIVERSO</div>
                   <div style="font-size:26px;font-weight:900;font-style:italic">${champ.name}</div>
                   <div style="font-size:12px;color:var(--muted)">${champ.winQuote}</div>
                 </div>
               </div>
               <button class="btn btn-gold" id="tb-champ-new">CREAR OTRO TORNEO</button>
             </div>`
          : ''
      }

      <div class="bracket-scroll">
        ${state.rounds
          .map((round, rIdx) => {
            const label = getRoundLabel(rIdx, state.rounds.length);
            const isFinal = rIdx === state.rounds.length - 1;
            return `
              <div class="bracket-round">
                <div class="bracket-round-title">${label}</div>
                ${round
                  .map((m) => {
                    const f1 = m.p1Id ? getFighterById(m.p1Id) : null;
                    const f2 = m.p2Id ? getFighterById(m.p2Id) : null;
                    const ready = Boolean(f1 && f2 && !m.played && rIdx === state.currentRound);
                    return `
                      <div class="bracket-match-card ${m.isPlayerMatch ? 'player-match' : ''} ${isFinal ? 'final-match' : ''}">
                        <div class="bracket-slot ${m.winnerId && m.winnerId === m.p1Id ? 'winner' : ''}">
                          <span style="display:flex;align-items:center;">
                            ${f1 ? `<img src="${getFighterPortraitUrl(f1)}" />${f1.shortName}` : 'Por definir'}
                          </span>
                          <span>${m.winnerId && m.winnerId === m.p1Id ? '✓' : ''}</span>
                        </div>
                        <div class="bracket-slot ${m.winnerId && m.winnerId === m.p2Id ? 'winner' : ''}">
                          <span style="display:flex;align-items:center;">
                            ${f2 ? `<img src="${getFighterPortraitUrl(f2)}" />${f2.shortName}` : 'Por definir'}
                          </span>
                          <span>${m.winnerId && m.winnerId === m.p2Id ? '✓' : ''}</span>
                        </div>
                        ${
                          m.scoreText
                            ? `<div style="font-size:10px;color:var(--muted);text-align:right">Marcador: ${m.scoreText}</div>`
                            : ''
                        }
                        ${
                          ready
                            ? `<button class="btn btn-sm ${m.isPlayerMatch ? 'btn-primary' : ''}" data-play-mid="${m.id}" data-ai="${m.isPlayerMatch ? '0' : '1'}">
                                 ${m.isPlayerMatch ? (isFinal ? '🔥 JUGAR GRAN FINAL' : '⚔ JUGAR COMBATE') : '👁 VER IA EN VIVO'}
                               </button>`
                            : ''
                        }
                      </div>`;
                  })
                  .join('')}
              </div>`;
          })
          .join('')}
      </div>

      <div class="rules-bar">
        <div style="font-size:13px;color:var(--muted)">
          ${
            champ
              ? `Torneo finalizado · Combates jugados: ${state.stats.matchesPlayed}`
              : state.eliminated
                ? 'Has sido eliminado. Puedes simular el resto para conocer al campeón.'
                : `Ronda actual: <strong style="color:var(--gold)">${getRoundLabel(state.currentRound, state.rounds.length)}</strong>`
          }
        </div>
        <div style="display:flex;gap:10px;">
          ${
            !champ
              ? `<button class="btn" id="tb-sim-round">Simular Combates IA de la Ronda</button>`
              : ''
          }
          ${
            nextMatch && nextMatch.isPlayerMatch && !state.eliminated
              ? `<button class="btn btn-primary" id="tb-play-next">JUGAR MI SIGUIENTE COMBATE →</button>`
              : ''
          }
        </div>
      </div>
    </div>
  `;

  root.querySelector('#tb-back')?.addEventListener('click', handlers.onBack);
  root.querySelector('#tb-new')?.addEventListener('click', handlers.onNewTournament);
  root.querySelector('#tb-champ-new')?.addEventListener('click', handlers.onNewTournament);
  root.querySelector('#tb-sim-round')?.addEventListener('click', () => {
    simulateRemainingAIMatchesInRound(state);
    audioEngine.playSfx('uiClick');
    handlers.onSimRound();
  });
  root.querySelector('#tb-play-next')?.addEventListener('click', () => {
    if (nextMatch) handlers.onPlayMatch(nextMatch, false);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-play-mid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mid = btn.dataset.playMid!;
      const ai = btn.dataset.ai === '1';
      const match = state.rounds[state.currentRound]?.find((m) => m.id === mid);
      if (match) handlers.onPlayMatch(match, ai);
    });
  });
}

export function renderArcadeScreen(
  root: HTMLElement,
  arcade: ArcadeState,
  onFightNext: () => void,
  onBack: () => void
): void {
  const player = getFighterById(arcade.playerFighterId);
  const current = arcade.stages[arcade.currentStageIndex];

  if (arcade.completed) {
    root.innerHTML = `
      <div class="screen vs-screen">
        <div class="title-kicker">★ MODO ARCADE COMPLETADO ★</div>
        <img src="${getFighterPortraitUrl(player)}" style="width:180px;height:180px;border-radius:18px;border:4px solid var(--gold);object-fit:cover"/>
        <h1 style="font-size:40px;font-style:italic;color:var(--gold)">FINAL DE ${player.name.toUpperCase()}</h1>
        <p style="max-width:680px;text-align:center;font-size:16px;line-height:1.6">${player.arcadeEnding}</p>
        <div style="font-size:15px;color:var(--cyan);font-weight:800">PUNTUACIÓN TOTAL: ${arcade.totalScore.toLocaleString()}</div>
        <button class="btn btn-primary btn-lg" id="arc-done">VOLVER AL MENÚ PRINCIPAL</button>
      </div>
    `;
    root.querySelector('#arc-done')?.addEventListener('click', onBack);
    return;
  }

  const opp = getFighterById(current.opponentId);
  const st = getStageById(current.stageId);
  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">MODO ARCADE · <span>${player.name.toUpperCase()}</span></div>
        <div class="topbar-meta">
          <span>Combate ${arcade.currentStageIndex + 1} / ${arcade.stages.length}</span>
          <span>Puntaje: <strong style="color:var(--gold)">${arcade.totalScore}</strong></span>
          <button class="btn btn-sm" id="arc-back">Salir</button>
        </div>
      </div>
      <div class="scroll-body" style="display:flex;flex-direction:column;align-items:center;gap:18px;max-width:960px;margin:0 auto;width:100%;">
        ${
          arcade.currentStageIndex === 0
            ? `<div class="settings-card" style="width:100%;border-color:var(--gold)">
                 <strong style="color:var(--gold);font-size:12px">INTRODUCCIÓN NARRATIVA</strong>
                 <p style="font-size:14px;line-height:1.5">${player.arcadeIntro}</p>
               </div>`
            : ''
        }
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          ${arcade.stages
            .map(
              (s, idx) => `
            <div style="padding:8px 12px;border-radius:10px;border:1px solid ${idx === arcade.currentStageIndex ? 'var(--gold)' : 'var(--border)'};background:${idx < arcade.currentStageIndex ? 'rgba(0,230,118,0.14)' : 'var(--panel)'};font-size:12px;font-weight:700;">
              ${idx + 1}. ${getFighterById(s.opponentId).shortName} ${s.isRival ? '★ Rival' : s.isBoss ? '👑 Jefe' : ''}
            </div>`
            )
            .join('')}
        </div>

        <div class="vs-split">
          <div class="vs-fighter p1">
            <img src="${getFighterPortraitUrl(player)}" />
            <h3>${player.name}</h3>
            <span style="font-size:12px;color:var(--cyan)">${player.universeLabel}</span>
          </div>
          <div class="vs-emblem">VS</div>
          <div class="vs-fighter p2">
            <img src="${getFighterPortraitUrl(opp)}" />
            <h3>${opp.name}</h3>
            <span style="font-size:12px;color:var(--red)">${current.label}</span>
          </div>
        </div>

        <div class="settings-card" style="width:100%;text-align:center">
          <div style="font-size:12px;color:var(--muted)">ESCENARIO: ${st.name}</div>
          <p style="font-size:15px;color:var(--gold);font-style:italic">${current.dialogueBefore}</p>
        </div>

        <button class="btn btn-primary btn-lg" id="arc-fight">PELEAR COMBATE ${arcade.currentStageIndex + 1} →</button>
      </div>
    </div>
  `;
  root.querySelector('#arc-back')?.addEventListener('click', onBack);
  root.querySelector('#arc-fight')?.addEventListener('click', onFightNext);
}

export function renderResultsScreen(
  root: HTMLElement,
  summary: MatchResultSummary,
  contextLabel: string,
  primaryActionLabel: string,
  onPrimaryAction: () => void,
  onRematch: (() => void) | null,
  onMenu: () => void
): void {
  const f1 = getFighterById(summary.p1FighterId);
  const f2 = getFighterById(summary.p2FighterId);
  const winner = summary.winnerSlot === 0 ? f1 : f2;

  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">RESULTADOS · <span>${contextLabel}</span></div>
        <button class="btn btn-sm" id="res-menu">Menú Principal</button>
      </div>
      <div class="scroll-body" style="max-width:920px;margin:0 auto;width:100%;">
        <div style="display:flex;align-items:center;gap:20px;background:var(--panel);border:2px solid var(--gold);border-radius:16px;padding:20px;margin-bottom:20px;flex-wrap:wrap;">
          <img src="${getFighterPortraitUrl(winner)}" style="width:110px;height:110px;border-radius:14px;border:3px solid var(--gold);object-fit:cover"/>
          <div style="flex:1;min-width:220px;">
            <div style="color:var(--gold);font-weight:900;font-size:12px;letter-spacing:0.12em">VICTORIA DE ${summary.winnerSlot === 0 ? 'JUGADOR 1' : 'JUGADOR 2 / IA'}</div>
            <h1 style="font-size:34px;font-weight:900;font-style:italic">${winner.name}</h1>
            <p style="color:var(--muted);font-size:14px;margin-top:4px">${winner.winQuote}</p>
          </div>
          <div style="font-size:34px;font-weight:900;color:var(--cyan)">${summary.p1Rounds} - ${summary.p2Rounds}</div>
        </div>

        <table class="move-list-table" style="background:var(--panel);border-radius:12px;overflow:hidden;margin-bottom:22px;">
          <thead>
            <tr><th>Estadística</th><th>${f1.shortName} (P1)</th><th>${f2.shortName} (P2)</th></tr>
          </thead>
          <tbody>
            <tr><td>Daño Total</td><td><strong>${summary.p1Stats.damageDealt}</strong></td><td><strong>${summary.p2Stats.damageDealt}</strong></td></tr>
            <tr><td>Combo Máximo</td><td><strong>${summary.p1Stats.maxCombo} hits</strong></td><td><strong>${summary.p2Stats.maxCombo} hits</strong></td></tr>
            <tr><td>Parries Perfectos</td><td>${summary.p1Stats.parries}</td><td>${summary.p2Stats.parries}</td></tr>
            <tr><td>Counter Hits</td><td>${summary.p1Stats.counterHits}</td><td>${summary.p2Stats.counterHits}</td></tr>
            <tr><td>Agarres</td><td>${summary.p1Stats.throwsLanded}</td><td>${summary.p2Stats.throwsLanded}</td></tr>
            <tr><td>Rebotes de Muro</td><td>${summary.p1Stats.wallBounces}</td><td>${summary.p2Stats.wallBounces}</td></tr>
            <tr><td>Ultimates Usados</td><td>${summary.p1Stats.ultimatesUsed}</td><td>${summary.p2Stats.ultimatesUsed}</td></tr>
          </tbody>
        </table>

        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
          <button class="btn btn-primary btn-lg" id="res-primary">${primaryActionLabel}</button>
          ${onRematch ? `<button class="btn btn-lg" id="res-rematch">Revancha</button>` : ''}
          <button class="btn btn-lg" id="res-home">Menú</button>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#res-primary')?.addEventListener('click', onPrimaryAction);
  root.querySelector('#res-rematch')?.addEventListener('click', () => onRematch?.());
  root.querySelector('#res-menu')?.addEventListener('click', onMenu);
  root.querySelector('#res-home')?.addEventListener('click', onMenu);
}

export function renderGalleryScreen(
  root: HTMLElement,
  prog: PlayerProgression,
  selectedId: string,
  onSelect: (id: string) => void,
  onBack: () => void
): void {
  const fighters = getAllFighters();
  const f = getFighterById(selectedId);
  const moves = [
    f.moves.light,
    f.moves.medium,
    f.moves.heavy,
    f.moves.launcher,
    f.moves.throw,
    f.moves.specialNeutral,
    f.moves.specialForward,
    f.moves.specialDown,
    f.moves.specialAir,
    f.moves.ultimate,
  ];

  root.innerHTML = `
    <div class="screen">
      <div class="topbar">
        <div class="topbar-title">GALERÍA Y <span>ESTADÍSTICAS</span></div>
        <button class="btn btn-sm" id="gal-back">Menú</button>
      </div>
      <div class="scroll-body">
        <div class="stats-cards">
          <div class="stat-tile"><strong>${prog.totalMatches}</strong><span>Combates</span></div>
          <div class="stat-tile"><strong>${prog.wins}</strong><span>Victorias</span></div>
          <div class="stat-tile"><strong>${prog.tournamentsWon}</strong><span>Torneos Ganados</span></div>
          <div class="stat-tile"><strong>${prog.arcadeClears.length}</strong><span>Finales Arcade</span></div>
          <div class="stat-tile"><strong>${prog.bestCombo}</strong><span>Mejor Combo</span></div>
          <div class="stat-tile"><strong>${prog.totalParries}</strong><span>Parries Totales</span></div>
        </div>

        <div style="display:grid;grid-template-columns:280px 1fr;gap:18px;align-items:start;">
          <div class="roster-grid" style="max-height:520px;">
            ${fighters
              .map(
                (item) => `
              <button class="roster-card ${item.id === selectedId ? 'selected-p1' : ''}" data-gid="${item.id}">
                <img src="${getFighterPortraitUrl(item)}" />
                <div class="roster-card-name">${item.shortName}</div>
              </button>`
              )
              .join('')}
          </div>

          <div class="settings-card">
            <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;">
              <img src="${getFighterPortraitUrl(f)}" style="width:120px;height:120px;border-radius:14px;border:3px solid var(--gold);object-fit:cover"/>
              <div style="flex:1;min-width:220px;">
                <span class="menu-card-badge">${f.universeLabel} · ${f.archetype.toUpperCase()}</span>
                <h2 style="font-size:28px;font-style:italic;margin-top:6px">${f.name}</h2>
                <div style="color:var(--gold);font-size:13px">${f.title}</div>
                <p style="font-size:13px;color:var(--muted);margin-top:6px;line-height:1.45">${f.bio}</p>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
              ${statBar('PODER', f.stats.powerRating)}
              ${statBar('VELOCIDAD', f.stats.speedRating)}
              ${statBar('ALCANCE', f.stats.rangeRating)}
              ${statBar('DEFENSA', f.stats.defenseRating)}
              ${statBar('TÉCNICA', f.stats.techniqueRating)}
            </div>
            <table class="move-list-table">
              <thead><tr><th>Movimiento</th><th>Tipo</th><th>Daño</th><th>Inicio / Act / Rec</th><th>Descripción</th></tr></thead>
              <tbody>
                ${moves
                  .map(
                    (m) =>
                      `<tr><td><strong>${m.name}</strong></td><td>${m.kind}</td><td>${m.damage}</td><td>${m.startup}f / ${m.active}f / ${m.recovery}f</td><td style="color:var(--muted)">${m.description}</td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#gal-back')?.addEventListener('click', onBack);
  root.querySelectorAll<HTMLButtonElement>('[data-gid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioEngine.playSfx('uiClick');
      onSelect(btn.dataset.gid!);
    });
  });
}

const KEY_LABELS: Array<[keyof KeyBindings, string]> = [
  ['left', 'Izquierda'],
  ['right', 'Derecha'],
  ['up', 'Saltar'],
  ['down', 'Agacharse'],
  ['light', 'Ataque Ligero'],
  ['medium', 'Ataque Medio'],
  ['heavy', 'Ataque Pesado'],
  ['special', 'Especial'],
  ['guard', 'Bloqueo / Parry'],
  ['dodge', 'Esquiva / Dash'],
  ['throwBtn', 'Agarre'],
  ['ultimate', 'Ultimate'],
  ['stageInteract', 'Interacción Escenario'],
];

export function renderSettingsScreen(
  root: HTMLElement,
  settings: GameSettings,
  onSave: (next: GameSettings) => void,
  onBack: () => void
): void {
  let listening: { slot: 'p1Keys' | 'p2Keys'; action: keyof KeyBindings } | null = null;

  const render = () => {
    root.innerHTML = `
      <div class="screen">
        <div class="topbar">
          <div class="topbar-title">CONFIGURACIÓN DE <span>AUDIO Y CONTROLES</span></div>
          <div class="topbar-meta">
            <button class="btn btn-sm" id="set-reset">Restaurar Valores</button>
            <button class="btn btn-sm btn-primary" id="set-back">Guardar y Volver</button>
          </div>
        </div>
        <div class="scroll-body">
          <div class="settings-grid">
            <div class="settings-card">
              <h3 style="color:var(--gold)">Audio y Video</h3>
              <label class="key-row"><span>Volumen General (${Math.round(settings.masterVolume * 100)}%)</span>
                <input type="range" id="vol-master" min="0" max="1" step="0.05" value="${settings.masterVolume}"/>
              </label>
              <label class="key-row"><span>Efectos SFX (${Math.round(settings.sfxVolume * 100)}%)</span>
                <input type="range" id="vol-sfx" min="0" max="1" step="0.05" value="${settings.sfxVolume}"/>
              </label>
              <label class="key-row"><span>Música de Escenarios (${Math.round(settings.musicVolume * 100)}%)</span>
                <input type="range" id="vol-music" min="0" max="1" step="0.05" value="${settings.musicVolume}"/>
              </label>
              <label class="key-row"><span>Vibración de Cámara (Screen Shake)</span>
                <input type="checkbox" id="opt-shake" ${settings.screenShake ? 'checked' : ''}/>
              </label>
              <label class="key-row"><span>Mostrar Hitboxes por Defecto</span>
                <input type="checkbox" id="opt-hb" ${settings.showHitboxesDefault ? 'checked' : ''}/>
              </label>
              <button class="btn btn-sm" id="btn-test-sfx">Probar Sonido</button>
            </div>

            <div class="settings-card">
              <h3 style="color:var(--cyan)">Controles Jugador 1</h3>
              ${KEY_LABELS.map(([k, lbl]) => {
                const isListening = listening?.slot === 'p1Keys' && listening.action === k;
                return `<div class="key-row"><span>${lbl}</span><button class="key-cap ${isListening ? 'listening' : ''}" data-slot="p1Keys" data-act="${k}">${isListening ? 'Pulsa una tecla...' : settings.p1Keys[k]}</button></div>`;
              }).join('')}
            </div>

            <div class="settings-card">
              <h3 style="color:var(--red)">Controles Jugador 2</h3>
              ${KEY_LABELS.map(([k, lbl]) => {
                const isListening = listening?.slot === 'p2Keys' && listening.action === k;
                return `<div class="key-row"><span>${lbl}</span><button class="key-cap ${isListening ? 'listening' : ''}" data-slot="p2Keys" data-act="${k}">${isListening ? 'Pulsa una tecla...' : settings.p2Keys[k]}</button></div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#vol-master')?.addEventListener('input', (e) => {
      settings.masterVolume = Number((e.target as HTMLInputElement).value);
      audioEngine.setVolumes(settings.masterVolume, settings.sfxVolume, settings.musicVolume);
      onSave(settings);
      render();
    });
    root.querySelector('#vol-sfx')?.addEventListener('input', (e) => {
      settings.sfxVolume = Number((e.target as HTMLInputElement).value);
      audioEngine.setVolumes(settings.masterVolume, settings.sfxVolume, settings.musicVolume);
      onSave(settings);
      render();
    });
    root.querySelector('#vol-music')?.addEventListener('input', (e) => {
      settings.musicVolume = Number((e.target as HTMLInputElement).value);
      audioEngine.setVolumes(settings.masterVolume, settings.sfxVolume, settings.musicVolume);
      onSave(settings);
      render();
    });
    root.querySelector('#opt-shake')?.addEventListener('change', (e) => {
      settings.screenShake = (e.target as HTMLInputElement).checked;
      onSave(settings);
    });
    root.querySelector('#opt-hb')?.addEventListener('change', (e) => {
      settings.showHitboxesDefault = (e.target as HTMLInputElement).checked;
      onSave(settings);
    });
    root.querySelector('#btn-test-sfx')?.addEventListener('click', () => {
      audioEngine.unlock();
      audioEngine.playSfx('parry');
    });
    root.querySelector('#set-reset')?.addEventListener('click', () => {
      Object.assign(settings, structuredClone(DEFAULT_SETTINGS));
      onSave(settings);
      render();
    });
    root.querySelector('#set-back')?.addEventListener('click', () => {
      window.removeEventListener('keydown', onKeyCapture);
      onSave(settings);
      onBack();
    });

    root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        listening = {
          slot: btn.dataset.slot as 'p1Keys' | 'p2Keys',
          action: btn.dataset.act as keyof KeyBindings,
        };
        render();
      });
    });
  };

  const onKeyCapture = (e: KeyboardEvent) => {
    if (!listening) return;
    e.preventDefault();
    settings[listening.slot][listening.action] = e.code;
    listening = null;
    onSave(settings);
    render();
  };

  window.addEventListener('keydown', onKeyCapture);
  render();
}
