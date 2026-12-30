'use strict';

const byId = id => document.getElementById(id);
const devices = {
  rootful: { width:768, height:1024, ios:'9.3.5', cpu:'ARM64', games:['1.6', 'HD 1.4'], pad:true },
  armv7: { width:320, height:480, ios:'6.1.3', cpu:'ARMv7', games:['1.5'] },
  'legacy-rootless': { width:375, height:667, ios:'12.4', cpu:'ARM64', games:['1.6'], readOnly:true },
  rootless: { width:375, height:812, ios:'16.7', cpu:'ARM64', games:['1.6'], readOnly:true, notch:true }
};

const samples = [
  ['Sandbox', 'Level', '1.1', 'MattOG', 'Build a tower as high as you can. There’s no move limit.'],
  ['Unlock All Levels', 'Mod', '1.0', 'wogfan', 'Make every chapter and level available on the map.'],
  ['World of Goo: Shatterbound', 'Mod', '1.1', 'maller', '26 years after World of Goo Corporation first opened up, you are sent to another planet and given the task to look for new goo species… will you make it out?'],
  ['Beauty’s Beautiful Bridge', 'Level', '1.0', 'Demo', 'Guide Beauty across a bridge of your own design.'],
  ['Lush Woods', 'Mod', '1.0', 'Demo', 'Explore a new forest in Chapter 5.'],
  ['World of Goo 1/2', 'Mod', '5.0', 'gooey goo', 'Thanks to sound compression, World of Goo 1/2 is no longer split up into two separate addins!'],
  ['Mind the Gap', 'Level', '1.0', 'maller', 'Reach the pipe on the other side of the gap.'],
  ['The Sketch Sandbox', 'Level', '0.1', 'Antion Guard Inc', 'A sandbox on a page of a sketchbook.'],
  ['Sparky', 'Level', '0.1', 'maller', 'Watch out for sparks.'],
  ['Lost in Paradise', 'Mod', '1.0', 'Demo', 'A different island and a new opening for Chapter 1.'],
  ['Level With Verity In It', 'Level', '0.1', 'fractal', 'Hey, it’s me!'],
  ['World of Goo Expedition', 'Mod', '2025.10.8', 'Spikey Goo', 'Set out on a new expedition.'],
  ['Advanced Game Menu', 'Mod', '0.5', 'wogfan', 'Extra options for the game menu.'],
  ['Windmill Hill', 'Level', '1.0', 'Demo', 'Climb through the turning blades.'],
  ['Cloud Steps', 'Level', '1.2', 'Demo', 'Build a staircase into the clouds.']
].map(([name, type, version, author, description]) => ({name, type, version, author, description}));

let device, landscape, game, installed, enabled, selected, automatic, applied;
let player, sortColumn, descending, previousFocus;
const dialog = document.querySelector('[role=dialog]');

function fit() {
  const frame = byId('device');
  const area = frame.parentElement;
  const scale = Math.min(1.65, (area.clientWidth-28)/frame.offsetWidth, (area.clientHeight-36)/frame.offsetHeight);
  frame.style.transform = `translate(-50%,-50%) scale(${scale})`;
}

function rotate() {
  const {width, height, pad, notch} = device;
  byId('device').className = [landscape && 'wide', pad && 'pad', notch && 'notch'].filter(Boolean).join(' ');
  byId('screen').style.width = (landscape ? height : width) + 'px';
  byId('screen').style.height = (landscape ? width : height) + 'px';
  byId('priority').textContent = pad || landscape
    ? 'If two add-ins change the same file, the one higher up wins.'
    : 'Higher add-ins take priority.';
  fit();
  dialog.style.setProperty('--action-limit', byId('screen').clientHeight*.55+'px');
  positionHelp();
}

function selectTab(name) {
  for (const button of document.querySelectorAll('[data-tab]')) {
    const active = button.dataset.tab === name;
    button.setAttribute('aria-pressed', active);
    byId(button.dataset.tab).hidden = !active;
  }
}

function reset() {
  closeDialog();
  hideHelp();
  device = devices[byId('build').value];
  landscape = Boolean(device.pad || device.notch);
  game = device.games[0];
  installed = samples.slice(0, 13);
  enabled = installed.slice(0, 2);
  selected = installed[2];
  automatic = false;
  applied = !device.readOnly;
  player = 0;
  sortColumn = -1;
  descending = false;
  byId('model').textContent = `iOStool 0.11.15   ·   iOS ${device.ios}   ·   ${device.cpu}`;
  byId('compact').checked = false;
  byId('descriptions').checked = true;
  for (const pane of ['options','scores','description']) byId(pane).scrollTop = 0;
  selectTab('mods');
  rotate();
  renderProfile();
  renderMods();
  byId('list').scrollTop = 0;
}

function button(label, action) {
  const control = document.createElement('button');
  control.textContent = label;
  control.onclick = action;
  return control;
}

function closeDialog() {
  if (byId('overlay').hidden) return;
  byId('overlay').hidden = true;
  previousFocus?.focus({preventScroll:true});
}

function show(title, content, choices = [['OK']]) {
  previousFocus = document.activeElement;
  const body = byId('body');
  byId('title').textContent = title;
  dialog.classList.toggle('large', content instanceof Node);
  body.classList.toggle('fields', Array.isArray(content));
  body.replaceChildren();
  if (Array.isArray(content)) {
    for (const [key, value] of content) {
      const label = document.createElement('b');
      label.textContent = key;
      body.append(label, value);
    }
  } else {
    body.append(content);
  }
  const actions = byId('actions');
  actions.replaceChildren();
  for (const [label, action] of choices) {
    actions.append(button(label, () => {
      closeDialog();
      action?.();
    }));
  }
  byId('overlay').hidden = false;
  actions.scrollTop = 0;
  body.scrollTop = 0;
  actions.firstElementChild.focus({preventScroll:true});
}

function pick(title, options, choose, detail = '') {
  show(title, detail, [...options.map(item => [item, () => choose(item)]), ['Cancel']]);
}

function previewOnly(title) {
  show(title, 'You’re in the preview. Nothing was saved or installed.');
}

function updateControls() {
  const index = enabled.indexOf(selected);
  byId('up').disabled = index <= 0;
  byId('down').disabled = index < 0 || index === enabled.length - 1;
  byId('enable').disabled = !selected || index >= 0;
  byId('disable').disabled = index < 0;
  byId('remove').disabled = byId('properties').disabled = !selected;
  byId('description').textContent = selected?.description || 'New levels go in the top left corner of Chapter 1.';
  byId('description').scrollTop = 0;
  byId('save').disabled = byId('launch').disabled = !enabled.length && !applied;
  const status = byId('status');
  status.textContent = automatic && enabled.length ? 'Auto\nexport' : device.readOnly ? 'Check\naccess' : `${enabled.length} enabled`;
  status.style.color = device.readOnly && !(automatic && enabled.length) ? '#a3291b' : '';
  byId('count').textContent = `${installed.length} installed · ${enabled.length} enabled`;
  byId('patch').hidden = game !== '1.6';
  byId('chooseGame').hidden = device.games.length < 2;
  byId('restore').disabled = !applied;
  byId('exportMode').textContent = automatic ? 'IPA Export · Always…' : 'IPA Export · Ask…';
  const state = device.readOnly ? 'Can’t write to res or properties' : applied ? 'Original files backed up' : 'Ready for review';
  byId('gameStatus').textContent = `World of Goo ${game} · ${game === '1.6' ? '64' : '32'}-bit\n${state}`;
  const legacy = device.cpu === 'ARMv7';
  const app = game === 'HD 1.4' ? 'woghd' : 'wog';
  const folder = legacy ? '/var/mobile/Applications' : '/var/containers/Bundle/Application';
  byId('gamePath').textContent = `${folder}/DEMO/${app}.app`;
  byId('modPath').textContent = '/var/mobile/Media/GooTool/Mods';
  byId('savePath').textContent = (legacy ? folder : '/var/mobile/Containers/Data/Application') +
    '/DEMO/Library/Preferences/com.2dboy.worldofgoo.plist';
}

function toggle(item) {
  selected = item;
  if (enabled.includes(item)) enabled = enabled.filter(entry => entry !== item);
  else enabled.push(item);
  renderMods(true);
}

function moveTo(index) {
  const from = enabled.indexOf(selected);
  if (from < 0 || index < 0 || index >= enabled.length) return;
  enabled.splice(from, 1);
  enabled.splice(index, 0, selected);
  renderMods(true);
}

function cells(row, values) {
  for (const value of values) {
    const span = document.createElement('span');
    span.textContent = value;
    row.append(span);
  }
}

function renderMods(reveal = false) {
  const list = byId('list');
  byId('mods').classList.toggle('compact', byId('compact').checked);
  byId('description').hidden = !byId('descriptions').checked;
  const ordered = enabled.concat(installed.filter(item => !enabled.includes(item)));
  const rows = ordered.map(item => {
    const row = document.createElement('div');
    row.className = item === selected ? 'row selected' : 'row';
    row.tabIndex = 0;
    row.title = item.name;
    cells(row, [item.name, item.type, item.version, item.author]);
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = enabled.includes(item);
    check.setAttribute('aria-label', item.name);
    check.onchange = () => toggle(item);
    label.append(check);
    row.append(label);
    row.onclick = event => {
      if (label.contains(event.target)) return;
      selected = item;
      list.querySelector('.selected')?.classList.remove('selected');
      row.classList.add('selected');
      updateControls();
    };
    row.onkeydown = event => {
      if (event.target !== row) return;
      if (event.key === 'Enter') row.click();
      if (event.key === ' ') { event.preventDefault(); toggle(item); }
    };
    if (check.checked) {
      row.draggable = true;
      row.ondragstart = event => {
        row.classList.add('dragging');
        event.dataTransfer.setData('text/plain', item.name);
      };
      row.ondragover = event => {
        if (!list.querySelector('.dragging')) return;
        event.preventDefault();
        row.classList.add('target');
      };
      row.ondragleave = () => row.classList.remove('target');
      row.ondragend = () => list.querySelectorAll('.row').forEach(r => r.classList.remove('dragging','target'));
      row.ondrop = event => {
        event.preventDefault();
        if (!list.querySelector('.dragging')) return;
        selected = enabled.find(entry => entry.name === event.dataTransfer.getData('text/plain'));
        moveTo(enabled.indexOf(item));
      };
    }
    return row;
  });
  list.replaceChildren(...rows);
  updateControls();
  if (reveal) list.querySelector('.selected')?.scrollIntoView({block:'nearest'});
}

const levels = [
  ['Up_Again',29,9,40], ['Double_Divide',16,31,53], ['Green_Worm',8,38,56],
  ['Spike_Pit',34,62,96], ['Zig_Zag_Towers',36,102,172], ['Wall_Climbers',33,24,54],
  ['Roof_Reconstruction',19,83,144], ['Over_The_Peaks',39,48,89], ['Energy',20,123,96],
  ['Two_Bridges',7,80,215], ['Perilous_Cave',50,121,332], ['PRC_Destruction',30,137,490],
  ['Snow_Full',12,13,59], ['Hangful',21,45,49], ['WindySummit',33,125,93], ['Strange_Presence',43,29,59]
];

function drawTower(rows) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const element = (name, attributes, parent = svg) => {
    const node = document.createElementNS(svg.namespaceURI, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key,value);
    parent.append(node);
    return node;
  };
  svg.setAttribute('viewBox','0 0 200 300');
  const sky = element('linearGradient',{id:'sky'+rows,x2:'0%',y2:'100%'},element('defs',{}));
  ['#8187ff','#c1caff','#7982ef'].forEach((color,i) => element('stop',{offset:i/2,'stop-color':color},sky));
  element('rect',{width:200,height:300,fill:'url(#sky'+rows+')'});
  for (let i=0; i<8; i++) {
    element('path',{d:`M ${8+i*27} 0 q -10 34 0 78 t 0 78 t 0 78 t 0 78`,stroke:'#ffffff30','stroke-width':3,fill:'none'});
  }
  element('rect',{y:289,width:200,height:11,fill:'#41331c'});
  element('path',{d:'M0 291 Q40 287 98 291 T200 290',stroke:'#719e20','stroke-width':6,fill:'none'});
  const strands = element('g',{stroke:'#22232b','stroke-width':2.7});
  const balls = element('g',{fill:'#19191d'});
  function connect(a,b) {
    element('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y},strands);
  }
  let below = [];
  for (let r=0; r<rows; r++) {
    const count = Math.max(2, 10-Math.floor(r/2));
    const current = [];
    for (let i=0; i<count; i++) {
      const x = 100+(i-(count-1)/2)*18 + Math.sin(r*3+i*11)*3 + Math.sin(r*.5)*4;
      const y = 286-r*15 + Math.cos(i*9+r*8)*3;
      if (i) connect(current[i-1], {x,y});
      if (r) {
        connect(below[i], {x,y});
        if (below[i+1]) connect(below[i+1], {x,y});
      }
      element('circle',{cx:x,cy:y,r:4.4},balls);
      element('circle',{cx:x-1,cy:y-1.4,r:1,fill:'#646472'},balls);
      current.push({x,y});
    }
    below = current;
  }
  return svg;
}

function renderProfile() {
  const name = player ? 'Builder' : 'Player 1';
  const scores = levels.slice(0,player ? 6 : levels.length);
  byId('choose').textContent = name+'  ▾';
  byId('stats').replaceChildren();
  cells(byId('stats'), ['Name',name,'Play Time',player ? '34m 12s' : '3h 51m 16s','Levels Played',scores.length,
    'Flags',player ? 'None.' : 'GooCorp Unlocked, Whistle Found']);
  byId('height').replaceChildren();
  cells(byId('height'), ['Height',player ? '8.215 m' : '23.842 m','Balls',player ? '78 of 90' : '228 of 300',
    'Node Balls',player ? 54 : 108,'Strand Balls',player ? 24 : 120]);
  byId('expand').replaceChildren(drawTower(player ? 6 : 19));
  const columns = byId('columns');
  columns.className = 'score';
  columns.replaceChildren();
  ['Level','Most Balls','Min Moves','Best Time'].forEach((heading, i) => {
    const arrow = sortColumn === i ? (descending ? ' ↓' : ' ↑') : '';
    const control = button(heading+arrow, () => {
      descending = sortColumn === i && !descending;
      sortColumn = i;
      renderProfile();
    });
    control.title = heading+arrow;
    columns.append(control);
  });
  if (sortColumn >= 0) {
    scores.sort((a,b) => {
      const diff = sortColumn ? a[sortColumn]-b[sortColumn] : a[0].localeCompare(b[0]);
      return descending ? -diff : diff;
    });
  }
  byId('scores').replaceChildren(...scores.map(values => {
    const row = document.createElement('div');
    row.className = 'score';
    cells(row,values);
    return row;
  }));
  byId('scores').scrollTop = 0;
}

function review(launch) {
  if (!enabled.length) return restore();
  const summary = enabled.map(item => item.name).join('\n');
  const exportIPA = device.readOnly || automatic;
  const action = exportIPA ? 'Export Modded IPA' : 'Apply';
  const note = exportIPA
    ? 'After your first successful export, Save makes an IPA automatically for this game. Change that in Options → IPA Export. This preview won’t create a file.'
    : 'Apply restores the original files, then installs the add-ins you checked. Here, it only changes the preview.';
  show(exportIPA ? 'Export Modded IPA?' : 'Review changes', summary+'\n\n'+note, [
    ['Cancel'], [action, () => {
      if (exportIPA) automatic = true;
      else applied = true;
      updateControls();
      previewOnly(launch ? 'Save and Launch World of Goo!' : action);
    }]
  ]);
}

function restore() {
  show('Restore original files?', 'Turn off all add-ins and restore the sample game? Your own files won’t change.', [
    ['Cancel'], ['Restore', () => { applied = false; enabled = []; renderMods(); previewOnly('Restore'); }]
  ]);
}

function paths() {
  return [['World of Goo',byId('gamePath').textContent], ['Add-in folder',byId('modPath').textContent],
          ['Profile',byId('savePath').textContent]];
}

const topics = {
  Manual: () => [
    ['Mods and Levels', 'Tap an add-in to see what it does. Check the box next to it to turn it on. It’ll go just below the other add-ins you’ve turned on.\n\nIf two add-ins change the same file, the one higher up wins. Use the arrows to change the order.'],
    ['Save', 'Close World of Goo and tap Save. Check the list, then tap Apply. If you’ve set IPA Export to Always, Save makes an IPA instead.\n\nTo undo changes you applied directly, go to Options → Restore original files.'],
    ['Profile', 'Tap your tower for a closer look. You can also tap a column heading to sort your scores.', ''],
    ['', 'iOStool is not affiliated with World of Goo or 2D Boy.']
  ],
  FAQ: () => [
    ['How do I install an add-in?', 'Share a trusted .goomod file with iOStool. You can also copy it to World of Goo’s Documents folder, then go to Mods and Levels → Install add-in. Pull down on the list to refresh it.'],
    ['How do I check for updates?', 'In Mods and Levels, tap Check for Updates. If there’s a newer build of iOStool, refresh your sources in Sileo or Cydia before you upgrade.'],
    ['I added a level. Where is it?', 'Open Chapter 1 and scroll up and to the left. If you’re also using a chapter pack, check whether it replaces that map.'],
    ['How do I change the order?', 'Hold down a checked add-in and drag it, or tap it and use the arrows. For example, if two mods change the intro, put the one you want to see higher on the list.'],
    ['Can I save a picture of my tower?', 'Go to Profile and tap Save Image. Pick Full size or Thumbnail to keep the sky and ground, or Transparent if you just want the tower. The PNG goes in World of Goo’s Documents folder.'],
    ['I checked an add-in. Why hasn’t the game changed?', 'Checking the box just puts it on your list. Close World of Goo, tap Save, then confirm Apply. If you got an IPA instead, you’ll need to install it before you see the changes.']
  ],
  Troubleshooting: () => [
    ['Why am I getting an IPA instead of Apply?', 'If iOStool can’t write to the game, choose Export Modded IPA. It’ll use the files it’s already converted. After the first successful export, Save remembers that choice for this game. To try Apply again, go to Options → IPA Export → Ask on next export.\n\nStart with the original IPA for your version of World of Goo. Save it as /var/mobile/Media/GooTool/Base.ipa. For iPad 1.0, iPhone 1.3, HD 1.4 and 1.6, iOStool also checks Media/Downloads for the original filename.\n\nYou’ll find the new IPA in Media/Downloads. To open it automatically, enable the URL scheme in TrollStore Lite or TrollStore. You can check folder permissions under Help → Generate Diagnostic Report.'],
    ['Can I get the fixes without any mods?', 'If you have 64-bit World of Goo 1.6 build 105, go to Options → Patch original game. Use the original, unmodified IPA. You’ll get a separate IPA with just the profile, display and camera fixes. Your add-ins stay checked and your IPA Export setting stays the same.'],
    ['Game Center profiles', 'If the game says a profile belongs to you but won’t let you use it, try Export Modded IPA. On 64-bit World of Goo 1.6 build 105, this fixes how the game compares player IDs. The game still checks who owns the profile.'],
    ['Landscape and world map', 'If you’re using an older export of 64-bit World of Goo 1.6 build 105, rebuild it from the original IPA. New exports ask iOS to keep the game in full-screen landscape, even when you open Achievements. Maps with the original 1095 × 600 bounds also keep their full height on wide screens.'],
    ['Where’s my profile?', 'Check Options → File Locations. If you have two copies of World of Goo, tap Choose Game in Options and pick the one you play. Play a level, close the game, then tap Refresh in Profile.\n\nOn 1.6, if iOS won’t let iOStool read your save, copy com.2dboy.worldofgoo.plist from the game’s Library/Preferences folder to Media/GooTool and tap Refresh. That copy is a snapshot. To see your latest scores, copy the file again and refresh.\n\niOStool supports iPad 1.0, iPhone and iPad 1.3, HD 1.4, iPhone 1.5 and universal 1.6.'],
    ['Why is an add-in red?', 'Tap the red add-in, then Properties. If it needs another add-in, check which version you need, then install and enable it. A name can also turn red if iOStool can’t read the file.'],
    ['What if a save stops halfway through?', 'Keep World of Goo closed and leave the backup folder where it is. Tap Options → Restore original files. If another tool changed a file, undo that edit before trying again.'],
    ['World of Goo won’t open', 'If iOStool finished saving, try opening World of Goo from your Home Screen. If the game crashes, go to Options → Restore original files, then try one add-in at a time.']
  ],
  'Generate Diagnostic Report': () => [
    ['Sample report',byId('model').textContent],['Game',byId('gameStatus').textContent],
    ['Add-ins',byId('count').textContent], ...paths()
  ],
  'About iOStool': () => [
    ['iOStool 0.11.15', byId('build').selectedOptions[0].textContent],
    ['Credits','Based on David C. A. Croft’s GooTool.\n\niOStool is not affiliated with World of Goo or 2D Boy.']
  ]
};

function hideHelp() {
  byId('menu').hidden = true;
  byId('help').setAttribute('aria-expanded','false');
}

function positionHelp() {
  byId('menu').style.top = byId('help').parentElement.offsetTop + byId('help').offsetHeight + 'px';
}

for (const [title, data] of Object.entries(topics)) {
  byId('menu').append(button(title, () => {
    hideHelp();
    byId('help').focus();
    show(title,data());
  }));
}
byId('help').onclick = () => {
  if (!byId('menu').hidden) return hideHelp();
  positionHelp();
  byId('menu').hidden = false;
  byId('help').setAttribute('aria-expanded','true');
};
document.addEventListener('click', event => {
  if (!event.target.closest('#help,#menu')) hideHelp();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeDialog(); hideHelp(); }
  if (event.key === 'Tab' && !byId('overlay').hidden) {
    const actions = byId('actions');
    const first = actions.firstElementChild, last = actions.lastElementChild;
    if (document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
});

for (const tab of document.querySelectorAll('[data-tab]')) tab.onclick = () => selectTab(tab.dataset.tab);
byId('properties').onclick = () => show('About '+selected.type+' '+selected.name, [
  ['Name',selected.name],['Version',selected.version],['Author',selected.author],['Depends on','None'],
  ['Description',selected.description],['File',selected.name+'.goomod']
]);
byId('enable').onclick = byId('disable').onclick = () => toggle(selected);
byId('up').onclick = () => moveTo(enabled.indexOf(selected)-1);
byId('down').onclick = () => moveTo(enabled.indexOf(selected)+1);
byId('remove').onclick = () => show('Uninstall this add-in?', 'Move '+selected.name+' to GooTool/Removed? This only changes the sample list.', [
  ['Cancel'],['Uninstall', () => {
    installed = installed.filter(item => item !== selected);
    enabled = enabled.filter(item => item !== selected);
    selected = enabled[0] || installed[0];
    renderMods();
  }]
]);
byId('install').onclick = () => {
  const available = samples.filter(item => !installed.includes(item));
  if (!available.length) return show('Install add-in','All sample add-ins are installed.');
  pick('Install add-in',available.map(item => item.name+'.goomod'), file => {
    selected = available.find(item => item.name+'.goomod' === file);
    installed.push(selected);
    renderMods(true);
  });
};
byId('updates').onclick = () => show('Check for Updates','iOStool 0.11.15\n\nOpen iOStool on your device to check for updates. This preview works offline.');
byId('save').onclick = () => review(false);
byId('launch').onclick = () => review(true);
byId('restore').onclick = restore;
byId('compact').onchange = byId('descriptions').onchange = () => renderMods();
byId('patch').onclick = () => show('Patch original game','Try an export with just the profile, display and camera fixes? Your add-ins stay checked, but the IPA leaves them out.', [
  ['Cancel'], ['Export IPA', () => previewOnly('Export IPA')]
]);
byId('exportMode').onclick = () => pick('IPA Export',['Ask on next export','Always export IPA'], mode => {
  automatic = mode === 'Always export IPA';
  updateControls();
}, 'Choose “Ask” to apply add-ins directly if possible. If the game blocks access, you’ll get a choice.\n\n“Always” makes an IPA for TrollStore Lite or TrollStore.');
byId('chooseGame').onclick = () => pick('Choose Game',device.games, edition => {
  game = edition;
  updateControls();
}, 'You can use different add-ins for each game. Each one also has its own profiles and backups.');
for (const field of document.querySelectorAll('.locations button')) field.onclick = () => show('File Locations',paths());
byId('choose').onclick = () => pick('Select Profile',['Player 1','Builder'], name => {
  player = Number(name === 'Builder');
  renderProfile();
});
byId('refresh').onclick = () => { sortColumn = -1; renderProfile(); };
byId('expand').onclick = () => show((player ? 'Builder' : 'Player 1')+' · Tower',drawTower(player ? 6 : 19),[['Close']]);
byId('saveImage').onclick = () => pick('Save tower PNG to World of Goo’s Documents folder',
  ['Full size','Thumbnail','Transparent'],previewOnly);

function readBuild() {
  const variant = location.hash.slice(1);
  byId('build').value = Object.hasOwn(devices,variant) ? variant : 'rootful';
  reset();
}
byId('build').onchange = () => { location.hash = byId('build').value; };
byId('rotate').onclick = () => { landscape = !landscape; rotate(); };
byId('reset').onclick = reset;
window.addEventListener('hashchange',readBuild);
window.addEventListener('resize',fit);
readBuild();
