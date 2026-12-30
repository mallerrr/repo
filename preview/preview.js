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
    ? 'If two add-ins change the same file, the one higher on the list takes priority.'
    : 'Add-ins higher on the list take priority.';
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
  byId('model').textContent = `iOStool 0.11.14   ·   iOS ${device.ios}   ·   ${device.cpu}`;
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
  show(title, 'This preview leaves your files untouched and keeps other apps closed.');
}

function updateControls() {
  const index = enabled.indexOf(selected);
  byId('up').disabled = index <= 0;
  byId('down').disabled = index < 0 || index === enabled.length - 1;
  byId('enable').disabled = !selected || index >= 0;
  byId('disable').disabled = index < 0;
  byId('remove').disabled = byId('properties').disabled = !selected;
  byId('description').textContent = selected?.description || 'Find new levels in the top left corner of Chapter 1.';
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
  const state = device.readOnly ? 'Access blocked for res and properties' : applied ? 'Original files backed up' : 'Ready for review';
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
    ? 'In the app, Save will export an IPA automatically after the first successful export. You can change this in Options → IPA Export. This preview won’t create a file.'
    : 'In the app, Apply restores the original files before applying the selected add-ins. This only changes the preview.';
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
  show('Restore original files?', 'Clear the enabled add-ins and restore the sample game? This only affects the preview.', [
    ['Cancel'], ['Restore', () => { applied = false; enabled = []; renderMods(); previewOnly('Restore'); }]
  ]);
}

function paths() {
  return [['World of Goo',byId('gamePath').textContent], ['Add-in folder',byId('modPath').textContent],
          ['Profile',byId('savePath').textContent]];
}

const topics = {
  Manual: () => [
    ['Mods and Levels', 'Tap an add-in to read about it. Check Enabled to move it just below the other enabled add-ins. If two change the same file, the higher one takes priority. Use the arrows to move it up or down.'],
    ['Save', 'Close World of Goo, then tap Save. Review the changes before you tap Apply. If you’ve set IPA Export to Always, Save exports an IPA instead. To undo changes made directly to the game, go to Options → Restore original files.'],
    ['Profile', 'Tap your tower to see it full size. Tap a column heading to sort your scores.', ''],
    ['', 'iOStool is not affiliated with World of Goo or 2D Boy.']
  ],
  FAQ: () => [
    ['How do I install an add-in?', 'Copy a trusted .goomod file to the game’s Documents folder. In Mods and Levels, tap Install add-in and choose the file. Pull down on the list to refresh it.'],
    ['How do I check for updates?', 'Tap Check for Updates to see if there’s a newer version of iOStool for your build. Refresh your sources in Sileo or Cydia before you upgrade.'],
    ['Where are my levels?', 'Look in the top left corner of Chapter 1. If you’ve enabled a chapter pack, it may have replaced the map.'],
    ['How do I change the order?', 'Press and hold an enabled add-in, then drag it. You can also select it and use the arrows. If two add-ins change the same file, the one higher on the list takes priority.'],
    ['How do I save my tower?', 'In Profile, tap Save Image. Full size and Thumbnail include the sky and ground. Choose Transparent for just the tower. You’ll find the PNG in the game’s Documents folder.'],
    ['When does the game change?', 'Close the game first. Apply and Restore change the installed game once you confirm. If you export an IPA, the game changes only when you install it.']
  ],
  Troubleshooting: () => [
    ['What if iOStool can’t write to the game?', 'Tap Save to check the folders your add-ins need. If access is blocked, choose Export Modded IPA to use the files iOStool has already prepared. After the first successful export, Save will export automatically for this game. To change that, go to Options → IPA Export.\n\nUse the original IPA for your version of World of Goo. Put it in Media/Downloads for iPad 1.0, iPhone 1.3, HD 1.4 or 1.6, or save it as /var/mobile/Media/GooTool/Base.ipa.\n\niOStool saves the new IPA in Media/Downloads. To open it automatically, enable the URL scheme in TrollStore Lite or TrollStore. For folder permissions and errors, tap Help → Generate Diagnostic Report.'],
    ['Patch original game', 'For 64-bit World of Goo 1.6 build 105, start with the original, unmodified IPA. Choose Options → Patch original game to export a separate IPA with just the executable fixes. Your add-ins stay selected, but the export leaves them out. Your IPA Export setting stays the same.'],
    ['Game Center profiles', 'On 64-bit World of Goo 1.6 build 105, Export Modded IPA fixes how the game compares Game Center player IDs. The game still checks who owns each profile.'],
    ['Landscape and world map', 'On 64-bit World of Goo 1.6 build 105, new exports request full-screen landscape, even in Achievements. Maps with the original 1095 × 600 bounds keep their full height on wide screens. To update an older export, rebuild it from the original IPA.'],
    ['Can’t find your game or profile?', 'iOStool supports iPad 1.0, iPhone and iPad 1.3, HD 1.4, iPhone 1.5 and universal 1.6. If you have two games installed, use Options → Choose Game before enabling add-ins.\n\nCheck Options → File Locations. Play a level, close the game, then tap Refresh in Profile.\n\nIf iOS blocks access on 1.6, copy com.2dboy.worldofgoo.plist from the game’s Library/Preferences folder to Media/GooTool. Tap Refresh. This shows a snapshot. Copy the file again to see newer scores.'],
    ['Why is an add-in red?', 'Open Properties to see which add-ins and versions you need. Install and enable them first. A red name can also mean iOStool can’t read the file.'],
    ['A save stopped halfway through', 'Leave the game closed and keep the backup folder intact. Go to Options → Restore original files. If another tool changed a file, undo that edit before you try again.'],
    ['World of Goo won’t open', 'If the save finished, try opening the game yourself. If it crashes, restore the original files, then try one add-in at a time.']
  ],
  'Generate Diagnostic Report': () => [
    ['Sample report',byId('model').textContent],['Game',byId('gameStatus').textContent],
    ['Add-ins',byId('count').textContent], ...paths()
  ],
  'About iOStool': () => [
    ['iOStool 0.11.14', byId('build').selectedOptions[0].textContent],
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
byId('updates').onclick = () => show('Check for Updates','iOStool 0.11.14\n\nTo check for updates, open iOStool on your device. This preview stays offline.');
byId('save').onclick = () => review(false);
byId('launch').onclick = () => review(true);
byId('restore').onclick = restore;
byId('compact').onchange = byId('descriptions').onchange = () => renderMods();
byId('patch').onclick = () => show('Patch original game','Preview an export with just the profile, display and camera fixes? This leaves out all enabled add-ins.', [
  ['Cancel'], ['Export IPA', () => previewOnly('Export IPA')]
]);
byId('exportMode').onclick = () => pick('IPA Export',['Ask on next export','Always export IPA'], mode => {
  automatic = mode === 'Always export IPA';
  updateControls();
}, '“Ask” applies add-ins directly if possible and asks before exporting if access is blocked. “Always” exports an IPA for TrollStore Lite or TrollStore.');
byId('chooseGame').onclick = () => pick('Choose Game',device.games, edition => {
  game = edition;
  updateControls();
}, 'Each game keeps its own profiles, backups and list of enabled add-ins.');
for (const field of document.querySelectorAll('.locations button')) field.onclick = () => show('File Locations',paths());
byId('choose').onclick = () => pick('Select Profile',['Player 1','Builder'], name => {
  player = Number(name === 'Builder');
  renderProfile();
});
byId('refresh').onclick = () => { sortColumn = -1; renderProfile(); };
byId('expand').onclick = () => show((player ? 'Builder' : 'Player 1')+' · Tower',drawTower(player ? 6 : 19),[['Close']]);
byId('saveImage').onclick = () => pick('Save a PNG in the game’s Documents folder',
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
