// EXPERIMENT LAB - renderer script

const languages = ["Experiment","Lua","Java","JavaScript","Python","HTML","CSS","C++","C#","Batch","JSON","SQL","PHP","TypeScript","XML","YAML","Markdown"];
const languageDescriptions = {
    Experiment:"Built-in Dev Web language", Lua:"Lua scripting", Java:"Java programming",
    JavaScript:"JavaScript programming", Python:"Python programming", HTML:"Web page markup",
    CSS:"Web page styling", "C++":"C++ programming", "C#":"C# programming", Batch:"Windows batch scripts",
    JSON:"Structured data", SQL:"Database queries", PHP:"PHP programming", TypeScript:"Typed JavaScript",
    XML:"Markup language", YAML:"Configuration files", Markdown:"Formatted text"
};
const keywords = {
    Experiment:["print","echo","help","clear","time","about"],
    Lua:["local","function","end","if","then","else","for","while","return","nil","true","false","print","require"],
    Java:["public","private","static","void","class","new","return","if","else","for","while","int","String","boolean","import"],
    JavaScript:["const","let","var","function","return","if","else","for","while","class","new","async","await","import","export","console"],
    Python:["def","class","return","if","elif","else","for","while","import","from","as","print","True","False","None","lambda"],
    HTML:["html","head","body","div","span","script","style","button","input","title","p","h1"],
    CSS:["color","background","margin","padding","display","flex","grid","border","width","height","font-size","position"],
    "C++":["int","float","double","char","void","class","public","private","return","if","else","for","while","include","using","namespace"],
    "C#":["using","namespace","class","public","private","static","void","string","int","return","if","else","new"],
    Batch:["echo","set","if","else","goto","call","start","pause","exit","cls","title","for"],
    JSON:["true","false","null"], SQL:["SELECT","FROM","WHERE","INSERT","UPDATE","DELETE","CREATE","TABLE","JOIN","ORDER","GROUP"],
    PHP:["echo","function","class","public","private","return","if","else","foreach","while","namespace"],
    TypeScript:["const","let","function","interface","type","class","public","private","return","async","await","import"],
    XML:["xml","DOCTYPE"], YAML:["true","false","null"], Markdown:["#","##","###","**","-","[link]"]
};

let savedProjects = [];
try {
    savedProjects = JSON.parse(localStorage.getItem("experimentProjects") || "[]");
    if (!Array.isArray(savedProjects)) savedProjects = [];
} catch { savedProjects = []; }

let currentLanguage = "Experiment";
let openTabs = [];
let currentTab = "home";
let websiteCounter = 0;
const websiteTabs = {};
const editor = document.getElementById("code");
const suggestionBox = document.getElementById("suggestions");
let matches = [];
let selected = 0;
const defaultSettings = {theme:"system",tooltips:true,fontSize:14,tabSize:4,wordWrap:false,autocomplete:true,confirmDelete:true,clockMode:"digital",safeZone:{top:0,bottom:0,sides:0},safeZoneComplete:false};
let appSettings = {...defaultSettings};
try { appSettings = {...defaultSettings,...JSON.parse(localStorage.getItem("devWebSettings") || "{}")}; } catch {}
function saveSettings(){localStorage.setItem("devWebSettings",JSON.stringify(appSettings));}
function updateBrandIcon(){
  const link=document.querySelector('link[rel="icon"]');if(!link)return;
  const theme=document.documentElement.dataset.theme;
  const start=theme==="light"?"#5865f2":"#b66cff";
  const end=theme==="light"?"#25b99a":"#38d9ff";
  const svg="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\"><defs><linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop stop-color=\"${start}\"/><stop offset=\"1\" stop-color=\"${end}\"/></linearGradient></defs><rect width=\"64\" height=\"64\" rx=\"14\" fill=\"#101326\"/><path d=\"M10 27C15 12 28 6 42 9c5 1 9 3 12 7\" fill=\"none\" stroke=\"url(#g)\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"27\" r=\"6.5\" fill=\"url(#g)\"/><path d=\"M17 55c1.5-10.5 7-16 15-16s13.5 5.5 15 16\" fill=\"none\" stroke=\"url(#g)\" stroke-width=\"4.5\" stroke-linecap=\"round\"/></svg>";
  link.href="data:image/svg+xml,"+encodeURIComponent(svg.replace("#b66cff",start).replace("#38d9ff",end));
}
function applyTheme(){
  const light=window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
  const legacy={red:"r",orange:"o",yellow:"y",green:"g","light-green":"g","light green":"g",blue:"b","light-blue":"nb","light blue":"nb",purple:"p",magenta:"m"};
  const selected=legacy[appSettings.theme]||appSettings.theme;
  const supported=new Set(["system","dark","light","neon","r","o","y","g","ng","nb","b","db","p","m","mp","cp","flames","ocean","grass","cherry-bloom"]);
  const theme=supported.has(selected)?selected:"system";
  document.documentElement.dataset.theme=theme==="system"?(light?"light":"dark"):theme;
  updateBrandIcon();
  if(window.devWebUpdater && typeof window.devWebUpdater.setWindowTheme === "function") window.devWebUpdater.setWindowTheme(document.documentElement.dataset.theme);
}
if(window.matchMedia){const systemTheme=window.matchMedia("(prefers-color-scheme: light)");const refreshSystemTheme=()=>{if(appSettings.theme==="system")applyTheme();};if(systemTheme.addEventListener)systemTheme.addEventListener("change",refreshSystemTheme);else if(systemTheme.addListener)systemTheme.addListener(refreshSystemTheme);}
function applyEditorSettings(){
  ["code","debugCode","mcOutput"].forEach(id=>{
    const el=document.getElementById(id); if(!el)return;
    el.style.fontSize=appSettings.fontSize+"px"; el.style.tabSize=appSettings.tabSize;
    el.style.whiteSpace=appSettings.wordWrap?"pre-wrap":"pre";
    el.style.overflowX=appSettings.wordWrap?"hidden":"auto";
  });
}
function syncSettingsControls(){
  const map={themeSelect:"theme",tooltipsSetting:"tooltips",fontSizeSetting:"fontSize",tabSizeSetting:"tabSize",wordWrapSetting:"wordWrap",autocompleteSetting:"autocomplete",confirmDeleteSetting:"confirmDelete",clockModeSetting:"clockMode"};
  Object.entries(map).forEach(([id,key])=>{const el=document.getElementById(id);if(!el)return;if(el.type==="checkbox")el.checked=!!appSettings[key];else el.value=String(appSettings[key]);});
}
function updateSetting(key,value){
  if(!(key in defaultSettings))return; appSettings[key]=value; saveSettings(); applyTheme(); applyEditorSettings();
  if(key==="tooltips")document.querySelectorAll("[data-tooltip]").forEach(el=>el.classList.toggle("tooltips-disabled",!value));if(key==="clockMode"&&window.applyClockMode)window.applyClockMode();
}
function resetSettings(){
  appSettings={...defaultSettings};saveSettings();applyTheme();applyEditorSettings();syncSettingsControls();if(window.applySafeZone)applySafeZone();
  document.querySelectorAll("[data-tooltip]").forEach(el=>el.classList.remove("tooltips-disabled"));
}

// Navigation and tab management
const CREATOR_RESOURCES = [["minecraft-java","Minecraft Java","Game","https://www.minecraft.net/download","https://minecraft.wiki/w/Tutorials/Creating_a_resource_pack","Create a pack folder. Add pack.mcmeta with the format matching your game version. Add assets/minecraft/textures and correctly named PNG textures. Test in Options → Resource Packs. Check the game log and folder names if it does not appear."],["minecraft-bedrock","Minecraft Bedrock","Game","https://www.minecraft.net/download","https://learn.microsoft.com/minecraft/creator/","Create a folder under development_resource_packs for an RP or development_behavior_packs for a BP. Add manifest.json with unique header and module UUIDs. Use resources as the RP module type or data for a BP. Add files in the documented structure. Enable it in a test world and inspect Content Log errors."],["roblox","Roblox Studio","Game","https://create.roblox.com/","https://create.roblox.com/docs","Create a Baseplate project. Use Explorer and Properties to organize objects. Add a Script under ServerScriptService. Start with a small print message and test with Play. Read Output errors before publishing a private test."],["unity","Unity","Engine","https://unity.com/download","https://learn.unity.com/","Install Unity Hub and a supported editor. Create a 2D or 3D project. Add a GameObject to a Scene. Create a C# script and attach it to the object. Press Play and inspect the Console."],["unreal","Unreal Engine","Engine","https://www.unrealengine.com/download","https://dev.epicgames.com/documentation/en-us/unreal-engine","Install Epic Games Launcher and Unreal Engine. Start with a Games template. Add an Actor to a level. Open its Blueprint and connect an event to an action. Play in editor and inspect errors."],["godot","Godot","Engine","https://godotengine.org/download","https://docs.godotengine.org/en/stable/getting_started/step_by_step/","Create a project. Make a 2D scene with a Node2D root. Add a Sprite2D child. Attach a GDScript and write a small movement script. Run the scene and check the debugger."],["gdevelop","GDevelop","Engine","https://gdevelop.io/download","https://wiki.gdevelop.io/gdevelop5/","Create a project from a template. Add a scene and sprite. Open the Events editor. Add a condition and action, such as a key press that moves the player. Preview and adjust the logic."],["construct","Construct","Engine","https://www.construct.net/en/make-games/download","https://www.construct.net/en/tutorials","Create a project. Add a Sprite and animation. Add keyboard or platform behaviour. Use an Event Sheet for input and collisions. Preview and use the debugger."],["vscode","Visual Studio Code","Creator tool","https://code.visualstudio.com/download","https://code.visualstudio.com/docs","Open a project folder. Create a file with the right extension. Install only trusted extensions you need. Use the terminal and Problems panel. Save and use source control to track changes."],["chatgpt","ChatGPT","Creator tool","https://chatgpt.com/","https://help.openai.com/","Describe the project and desired result. Share a small code sample and exact error. Ask for an explanation before applying a change. Test suggestions in your project. Never paste passwords or private keys."],["claude","Claude","Creator tool","https://claude.ai/","https://docs.anthropic.com/","Explain your goal and language or engine. Provide a small example and expected behaviour. Ask for a step-by-step explanation. Verify against current docs and test it. Keep private credentials out of prompts."],["blender","Blender","Creator tool","https://www.blender.org/download/","https://docs.blender.org/manual/en/latest/","Start with a General project. Learn viewport navigation and selection. Add and edit a simple mesh. Apply materials and lighting. Export a format supported by your game engine."]];
const LANGUAGE_TUTORIALS = {"javascript":["JavaScript","Create index.html and script.js, link the script, use const and let, write reusable functions, respond to button clicks, then inspect browser developer tools for errors.","const message = 'Hello, world!';\nfunction greet(name) {\n  return 'Hello, ' + name + '!';\n}\nconsole.log(greet('Creator'));"],"python":["Python","Install Python, create main.py, use print for output, store values in variables, add if/else and loops, then run the file in a terminal and read any traceback.","name = 'Creator'\nfor step in range(1, 4):\n    print(step, 'Hello', name)"],"htmlcss":["HTML & CSS","Create index.html and style.css, add semantic page structure, link the stylesheet in head, use CSS for spacing and layout, then test different browser widths.","<main class=\"welcome\">\n  <h1>My first page</h1>\n  <p>Made with HTML and CSS.</p>\n</main>"],"java":["Java","Install a JDK, create Main.java, define class Main and a main method, compile with javac Main.java, run with java Main, then add methods to separate tasks.","public class Main {\n  public static void main(String[] args) {\n    System.out.println(\"Hello, creator!\");\n  }\n}"],"lua":["Lua","Create main.lua, use local variables, write functions for reusable actions, use tables to group values, run the script and check the first reported error.","local function greet(name)\n  print('Hello, ' .. name)\nend\ngreet('Creator')"],"cpp":["C++","Install a compiler, create main.cpp, include needed standard headers, start with int main, compile using a modern C++ standard and fix the first compiler error first.","#include <iostream>\nint main() {\n  std::cout << \"Hello, creator!\\n\";\n  return 0;\n}"],"csharp":["C#","Install .NET or your engine's C# tools, create a project, learn variables and methods, attach scripts to objects in Unity, inspect the Console and match APIs to your engine version.","using System;\nclass Program {\n  static void Main() {\n    Console.WriteLine(\"Hello, creator!\");\n  }\n}"],"json":["JSON & YAML","Use JSON for structured data and YAML for configuration. JSON strings use double quotes and do not allow comments or trailing commas. Validate nesting and check the schema required by the tool.","{\n  \"name\": \"Starter Project\",\n  \"version\": [1, 0, 0],\n  \"enabled\": true\n}"]};

function openCreatorResource(id){
 const item=CREATOR_RESOURCES.find(x=>x[0]===id);if(!item)return;
 const host=document.getElementById("creatorDetailContent");host.innerHTML="";
 const type=document.createElement("p");type.className="eyebrow";type.textContent=item[2];
 const h=document.createElement("h1");h.textContent=item[1];
 const panel=document.createElement("div");panel.className="panel";
 const row=document.createElement("div");row.className="button-row";
 [[item[3],"Open official download"],[item[4],"Official learning docs"]].forEach(spec=>{const a=document.createElement("a");a.className="download-pill";a.href=spec[0];a.target="_blank";a.rel="noopener noreferrer";a.textContent=spec[1];row.append(a);});
 const title=document.createElement("h2");title.textContent="Beginner tutorial";
 const list=document.createElement("ol");item[5].split(". ").forEach(step=>{const li=document.createElement("li");li.textContent=step;list.append(li);});
 panel.append(title,list,row);
 if(document.documentElement.classList.contains("web-build") && id.startsWith("minecraft-")){
  const note=document.createElement("p");note.className="muted";note.textContent="The learning guide and official documentation are available here. Dev Web's interactive Minecraft pack generators are desktop-only.";
  const release=document.createElement("a");release.href="https://github.com/GGXPlayer/DevWeb/releases";release.target="_blank";release.rel="noopener noreferrer";release.textContent="Get the desktop app";
  panel.append(note,release);
 }
 host.append(type,h,panel);openTool("creator-detail");
}
function openTutorial(id){
 const item=LANGUAGE_TUTORIALS[id];if(!item)return;const host=document.getElementById("tutorialDetailContent");host.innerHTML="";
 const panel=document.createElement("div");panel.className="panel";
 const h=document.createElement("h1");h.textContent=item[0]+" tutorial";
 const p=document.createElement("p");p.textContent=item[1];
 const code=document.createElement("pre");code.className="tutorial-code";code.textContent=item[2];
 panel.append(h,p,code);host.append(panel);openTool("tutorial-detail");
}

function goHome(){showPage("home");}
function tabGroupFor(page){if(["editor","debugger","runner"].includes(page))return "script-tools";if(page==="creator-detail")return "game-creator";return page;}
let tabSequence=[],draggedTabId=null,workspacePanes=[],activePane=0;
function initializeWorkspace(){
 const main=document.querySelector("main");if(!main||document.getElementById("workspace"))return;
 const pages=[...main.querySelectorAll(":scope > .page")],workspace=document.createElement("div");workspace.id="workspace";
 const left=document.createElement("div");left.className="workspace-pane";left.id="workspacePaneLeft";
 const splitter=document.createElement("div");splitter.id="workspaceSplitter";splitter.setAttribute("role","separator");splitter.setAttribute("aria-label","Resize split views");
 const handle=document.createElement("span");handle.className="splitter-handle";
 const close=document.createElement("button");close.type="button";close.className="splitter-close";close.textContent="×";close.title="Close split view";close.addEventListener("click",collapseSplitView);splitter.append(handle,close);
 const right=document.createElement("div");right.className="workspace-pane";right.id="workspacePaneRight";workspace.append(left,splitter,right);main.appendChild(workspace);pages.forEach(p=>left.appendChild(p));workspacePanes=[left,right];
 [left,right].forEach(pane=>{pane.addEventListener("dragover",e=>{e.preventDefault();pane.classList.add("split-drop-hover");});pane.addEventListener("dragleave",e=>{if(!pane.contains(e.relatedTarget))pane.classList.remove("split-drop-hover");});pane.addEventListener("drop",e=>{e.preventDefault();pane.classList.remove("split-drop-hover");const tab=draggedTabId||e.dataTransfer.getData("text/plain");if(!tab)return;const r=pane.getBoundingClientRect(),ratio=(e.clientX-r.left)/Math.max(1,r.width);if(ratio<.22)splitTabIntoPane(tab,0);else if(ratio>.78)splitTabIntoPane(tab,1);else showPage(pageForTab(tab));});});
 splitter.addEventListener("pointerdown",e=>{if(e.target===close)return;e.preventDefault();splitter.setPointerCapture(e.pointerId);const move=ev=>{const r=workspace.getBoundingClientRect(),pct=Math.max(22,Math.min(78,(ev.clientX-r.left)/r.width*100));workspace.style.setProperty("--split-left",pct+"%");};const up=()=>{splitter.removeEventListener("pointermove",move);splitter.removeEventListener("pointerup",up);splitter.removeEventListener("pointercancel",up);};splitter.addEventListener("pointermove",move);splitter.addEventListener("pointerup",up);splitter.addEventListener("pointercancel",up);});
}
function pageForTab(tab){if(tab==="script-tools"&&["editor","debugger","runner"].includes(currentTab))return currentTab;if(tab==="game-creator"&&currentTab==="creator-detail")return currentTab;return tab;}
function splitTabIntoPane(tab,destination){initializeWorkspace();const id=pageForTab(tab),page=document.getElementById(id);if(!page)return;const source=workspacePanes.findIndex(p=>p.contains(page));document.getElementById("workspace").classList.add("split");if(source>=0&&source!==destination&&page.classList.contains("active"))page.classList.remove("active");workspacePanes[destination].appendChild(page);if(source>=0&&source!==destination&&!workspacePanes[source].querySelector(".page.active")){const fallback=document.getElementById(source===0?"home":"script-tools");if(fallback&&workspacePanes[source].contains(fallback))fallback.classList.add("active");}activePane=destination;showPage(id);}
function collapseSplitView(){
 if(!workspacePanes.length)return;
 const left=workspacePanes[0],right=workspacePanes[1],leftActive=left.querySelector(".page.active"),rightActive=right.querySelector(".page.active");
 if(rightActive&&!leftActive){left.appendChild(rightActive);rightActive.classList.add("active");}
 else right.querySelectorAll(".page.active").forEach(page=>page.classList.remove("active"));
 [...right.querySelectorAll(".page")].forEach(page=>left.appendChild(page));
 document.getElementById("workspace").classList.remove("split");
 document.getElementById("workspace").style.removeProperty("--split-left");
 activePane=0;renderTabs();
}
function openTool(tool){if(tool==="minecraft")tool="game-creator";if(tool==="releases"||tool==="all-releases")loadReleases();const group=tabGroupFor(tool);if(!openTabs.includes(group))openTabs.push(group);if(!tabSequence.includes(group))tabSequence.push(group);showPage(tool);}
function showPage(page){initializeWorkspace();const target=document.getElementById(page);if(!target)return;const existing=workspacePanes.findIndex(p=>p.contains(target));if(existing>=0)activePane=existing;const pane=workspacePanes[activePane];pane.querySelectorAll(".page.active").forEach(p=>p.classList.remove("active"));if(target.parentElement!==pane)pane.appendChild(target);target.classList.add("active");currentTab=page;const tool=workspacePanes.some(pane=>{const active=pane.querySelector(".page.active");return active&&["editor","debugger","runner"].includes(active.id);}),bar=document.getElementById("languageBar"),sel=document.getElementById("languageSelect"),info=document.getElementById("languageInfo");if(bar)bar.classList.toggle("hidden",!tool);if(sel)sel.value=currentLanguage;if(info)info.textContent=languageDescriptions[currentLanguage]||"";renderTabs();if(page==="releases"||page==="all-releases")loadReleases();}
function renderTabs(){const c=document.getElementById("tabs");if(!c)return;c.replaceChildren();const valid=new Set([...openTabs,...Object.keys(websiteTabs)]);tabSequence=tabSequence.filter(t=>valid.has(t));[...valid].forEach(t=>{if(!tabSequence.includes(t))tabSequence.push(t);});const labels={"script-tools":"Script Tools",editor:"Script Tools",debugger:"Script Tools",runner:"Script Tools",releases:"Downloads","all-releases":"All Releases",minecraft:"Game Creator","game-creator":"Game Creator",tutorials:"Tutorials","creator-detail":"Game Creator","tutorial-detail":"Tutorial",toolbox:"Developer Toolbox",about:"About Dev Web",settings:"Settings",account:"Account",plugins:"Plugins","installed-plugins":"My Plugins",messages:"Messages"};tabSequence.forEach(tab=>{const d=document.createElement("div");d.className="tab"+(tabGroupFor(currentTab)===tab?" active":"");d.draggable=true;const n=document.createElement("span");n.textContent=websiteTabs[tab]?websiteTabs[tab].name:(labels[tab]||tab);const x=document.createElement("span");x.className="tab-close";x.textContent="×";x.title="Close tab";x.onclick=e=>{e.stopPropagation();closeTab(tab);};d.onclick=()=>showPage(tab);d.addEventListener("dragstart",e=>{draggedTabId=tab;d.classList.add("dragging");e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",tab);});d.addEventListener("dragend",()=>{draggedTabId=null;d.classList.remove("dragging");});d.addEventListener("dragover",e=>{e.preventDefault();d.classList.add("drop-target");});d.addEventListener("dragleave",()=>d.classList.remove("drop-target"));d.addEventListener("drop",e=>{e.preventDefault();d.classList.remove("drop-target");const from=draggedTabId||e.dataTransfer.getData("text/plain");if(!from||from===tab)return;const order=tabSequence.filter(t=>t!==from),at=order.indexOf(tab);order.splice(at<0?order.length:at,0,from);tabSequence=order;renderTabs();});d.append(n,x);c.appendChild(d);});renderInstalledPlugins();}
function getInstalledDevWebPlugins(){try{const saved=JSON.parse(localStorage.getItem("devWebInstalledPlugins")||'["messages"]');return Array.isArray(saved)?saved.filter(id=>id==="messages"):["messages"];}catch{return ["messages"];}}
function renderInstalledPlugins(){
 const button=document.getElementById("installedPluginsButton"),list=document.getElementById("installedPluginList");
 const installed=getInstalledDevWebPlugins();
 if(button)button.hidden=installed.length===0;
 if(list){list.replaceChildren();if(!installed.length){list.innerHTML='<p class="muted">No plugins installed yet. Browse the Plugins hub to get started.</p>';return;}
 installed.forEach(id=>{if(id!=="messages")return;const card=document.createElement("article");card.className="plugin-card plugin-featured";card.innerHTML='<div class="plugin-card-top"><span class="plugin-icon">💬</span><span class="plugin-status status-building">Installed</span></div><h2>Messages</h2><p class="muted">Find friends and chat with your DevWeb community.</p><button type="button">Open Messages</button>';card.querySelector("button").addEventListener("click",()=>openTool("messages"));list.appendChild(card);});}
}
function closeTab(tab){
 const wasActive=currentTab===tab||tabGroupFor(currentTab)===tab;
 const previousOrder=[...tabSequence];
 const previousIndex=previousOrder.indexOf(tab);
 const previousTab=previousIndex>0?previousOrder[previousIndex-1]:null;
 if(websiteTabs[tab]){const p=document.getElementById(tab);if(p){const v=p.querySelector("webview");if(v){try{v.src="about:blank";}catch{}}p.remove();}delete websiteTabs[tab];}
 openTabs=openTabs.filter(t=>t!==tab);tabSequence=tabSequence.filter(t=>t!==tab);
 if(wasActive){
  if(previousTab&&previousTab!==tab){
   const previousPage=previousTab==="script-tools"?"script-tools":previousTab==="game-creator"?"game-creator":previousTab;
   if(document.getElementById(previousPage))showPage(previousPage);else goHome();
  }else goHome();
 }else renderTabs();
 const workspace=document.getElementById("workspace");
 if(workspace&&workspace.classList.contains("split")&&workspacePanes.some(pane=>!pane.querySelector(".page.active")))collapseSplitView();
}
function initializeClock(){const digital=document.getElementById("clockDigital"),analog=document.getElementById("clockAnalog");if(!digital||!analog)return;const face=document.createElement("div");face.className="clock-face";["hour","minute","second"].forEach(k=>{const h=document.createElement("span");h.className="clock-hand "+k;face.appendChild(h);});const pin=document.createElement("span");pin.className="clock-pin";face.appendChild(pin);analog.replaceChildren(face);const update=()=>{const now=new Date(),s=now.getSeconds()+now.getMilliseconds()/1000,m=now.getMinutes()+s/60,h=(now.getHours()%12)+m/60;digital.textContent=now.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"});face.querySelector(".second").style.transform="translateX(-50%) rotate("+(s*6)+"deg)";face.querySelector(".minute").style.transform="translateX(-50%) rotate("+(m*6)+"deg)";face.querySelector(".hour").style.transform="translateX(-50%) rotate("+(h*30)+"deg)";};window.applyClockMode=()=>{const mode=appSettings.clockMode||"digital";digital.hidden=mode!=="digital";analog.hidden=mode!=="analog";};window.applyClockMode();update();setInterval(update,250);}

// Shared language selector
function changeLanguage(language) {
    if (!languages.includes(language)) return;
    currentLanguage = language;
    document.getElementById("languageInfo").textContent = languageDescriptions[language];
    suggestionBox.innerHTML = "";
}

// Project storage
function saveStorage() {
    localStorage.setItem("experimentProjects", JSON.stringify(savedProjects));
}

function saveProject() {
    const name = document.getElementById("filename").value.trim();
    if (!name) { alert("Enter a project name."); return; }

    const existing = savedProjects.find(p => p.name === name);
    if (existing) {
        existing.code = editor.value;
        existing.language = currentLanguage;
        existing.updated = new Date().toISOString();
    } else {
        savedProjects.push({ id:Date.now(), name, code:editor.value, language:currentLanguage, updated:new Date().toISOString() });
    }
    saveStorage();
    renderProjects();
    alert("Project saved!");
}

function renderProjects() {
    const container = document.getElementById("projects");
    container.innerHTML = "";
    if (!savedProjects.length) container.textContent = "No saved projects.";

    savedProjects.forEach(project => {
        const row = document.createElement("div");
        row.className = "project";
        const label = document.createElement("span");
        label.textContent = `📄 ${project.name} (${project.language || "Experiment"})`;
        const open = document.createElement("button");
        open.textContent = "Open";
        open.onclick = () => loadProject(project.id);
        const remove = document.createElement("button");
        remove.textContent = "Delete";
        remove.className = "danger";
        remove.onclick = () => deleteProject(project.id);
        row.append(label, open, remove);
        container.appendChild(row);
    });
    renderRunnerProjects();
}

function loadProject(id) {
    const project = savedProjects.find(p => p.id === id);
    if (!project) return;
    document.getElementById("filename").value = project.name;
    editor.value = project.code || "";
    changeLanguage(project.language || "Experiment");
    openTool("editor");
}

function deleteProject(id) {
    if (appSettings.confirmDelete && !confirm("Delete this project?")) return;
    savedProjects = savedProjects.filter(p => p.id !== id);
    saveStorage();
    renderProjects();
}

// Editor autocomplete
function updateSuggestions() {
    const pos = editor.selectionStart;
    const word = editor.value.slice(0, pos).match(/[a-zA-Z_]+$/)?.[0] || "";
    suggestionBox.innerHTML = "";
    matches = [];
    selected = 0;
    if (!word || !appSettings.autocomplete) return;

    matches = (keywords[currentLanguage] || []).filter(k =>
        k.toLowerCase().startsWith(word.toLowerCase()) && k !== word
    );
    matches.slice(0, 7).forEach(item => {
        const option = document.createElement("div");
        option.className = "suggestion";
        option.textContent = item;
        option.onclick = () => complete(item);
        suggestionBox.appendChild(option);
    });
    highlightSuggestion();
}

function highlightSuggestion() {
    [...suggestionBox.children].forEach((el, i) => el.classList.toggle("selected", i === selected));
}

function complete(word) {
    const pos = editor.selectionStart;
    const before = editor.value.slice(0, pos);
    const after = editor.value.slice(editor.selectionEnd);
    const prefix = before.replace(/[a-zA-Z_]+$/, "");
    editor.value = prefix + word + after;
    const newPos = prefix.length + word.length;
    editor.focus();
    editor.setSelectionRange(newPos, newPos);
    suggestionBox.innerHTML = "";
}

editor.addEventListener("input", updateSuggestions);
editor.addEventListener("keydown", event => {
    if (event.key === "Tab") {
        event.preventDefault();
        if (matches.length) complete(matches[selected]);
        else editor.setRangeText("    ", editor.selectionStart, editor.selectionEnd, "end");
    }
    if (event.key === "ArrowDown" && matches.length) {
        event.preventDefault(); selected = (selected + 1) % Math.min(matches.length, 7); highlightSuggestion();
    }
    if (event.key === "ArrowUp" && matches.length) {
        event.preventDefault(); selected = (selected - 1 + Math.min(matches.length, 7)) % Math.min(matches.length, 7); highlightSuggestion();
    }
    if (event.key === "Escape") suggestionBox.innerHTML = "";
    if (event.key === "Enter" && event.ctrlKey) { event.preventDefault(); runScript(); }
});

// Built-in Experiment language execution only
function executeCode(code, language) {
    if (language !== "Experiment") {
        return `The built-in runner currently supports Experiment only.\n\nSelected language: ${language}\n\nEditing and basic analysis are available. Running other languages requires their runtimes to be installed and configured.`;
    }
    const results = [];
    for (const [index, raw] of code.split("\n").entries()) {
        const line = raw.trim();
        if (!line || line.startsWith("//")) continue;
        if (line === "help") results.push("Commands: print, echo, time, about, clear");
        else if (line === "clear") results.length = 0;
        else if (line === "time") results.push(new Date().toLocaleTimeString());
        else if (line === "about") results.push("Dev Web");
        else if (line.startsWith("print(")) {
            const match = line.match(/^print\((.*)\)$/);
            if (!match) throw new Error(`Line ${index + 1}: Invalid print command.`);
            results.push(match[1].replace(/^["']|["']$/g, ""));
        } else if (line.startsWith("echo ")) results.push(line.slice(5));
        else throw new Error(`Line ${index + 1}: Unknown command: ${line}`);
    }
    return results.join("\n") || "Script finished.";
}

function runScript() {
    try { document.getElementById("output").textContent = executeCode(editor.value, currentLanguage); }
    catch (error) { document.getElementById("output").textContent = "ERROR: " + error.message; }
}

// Debugger
function debugScript() {
    const code = document.getElementById("debugCode").value;
    const lines = code.split("\n");
    const issues = [];
    const addError = (line, message, fix) => issues.push({line,message,fix});

    if (currentLanguage === "Experiment") {
        lines.forEach((raw, i) => {
            const line = raw.trim();
            if (!line || line.startsWith("//")) return;
            if (line.startsWith("print(") && !/^print\((.*)\)$/.test(line))
                addError(i+1, "Invalid print command.", 'Check parentheses. Example: print("Hello")');
            else if (line.startsWith("print") && !line.startsWith("print("))
                addError(i+1, "Incorrect print syntax.", 'Use print("Hello").');
            else if (line.startsWith("echo") && !line.startsWith("echo "))
                addError(i+1, "Missing space after echo.", "Use echo Hello.");
            else if (!["help","clear","time","about"].includes(line) && !line.startsWith("print(") && !line.startsWith("echo "))
                addError(i+1, "Unknown command.", "Check the command name or type help.");
        });
    } else if (["JavaScript","TypeScript","Java","C++","C#","Python","Lua","CSS"].includes(currentLanguage)) {
        checkBrackets(code, addError);
        if (currentLanguage === "Python") lines.forEach((line,i) => {
            const clean = line.trim();
            if (/^(def|class|if|elif|else|for|while|try|except|with)\b/.test(clean) && !clean.endsWith(":"))
                addError(i+1, "Possible missing colon.", "Python block statements normally end with :");
        });
        if (currentLanguage === "Lua") lines.forEach((line,i) => {
            if (/^local\s*$/.test(line.trim())) addError(i+1, "Incomplete local declaration.", "Add a variable name after local.");
        });
        if (currentLanguage === "CSS") lines.forEach((line,i) => {
            const clean = line.trim();
            if (clean.includes(":") && !/[;{}]$/.test(clean)) addError(i+1, "Possible missing semicolon.", "CSS declarations normally end with ;");
        });
    } else if (["HTML","XML"].includes(currentLanguage)) {
        const stack = [];
        const voidTags = ["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"];
        lines.forEach((line,i) => {
            [...line.matchAll(/<\/?([a-zA-Z][\w-]*)\b[^>]*>/g)].forEach(tag => {
                const full = tag[0], name = tag[1].toLowerCase();
                if (full.startsWith("</")) {
                    if (stack.length && stack[stack.length-1].name === name) stack.pop();
                    else addError(i+1, "Unexpected closing tag: " + name, "Check that your tags are correctly nested.");
                } else if (!full.endsWith("/>") && !voidTags.includes(name)) stack.push({name,line:i+1});
            });
        });
        stack.forEach(tag => addError(tag.line, "Unclosed HTML tag: " + tag.name, `Add a closing </${tag.name}> tag.`));
    } else if (currentLanguage === "JSON") {
        try { JSON.parse(code); }
        catch (error) { addError(getJsonErrorLine(error.message, code), error.message, "Check commas, quotation marks, brackets and property names."); }
    } else {
        addError(1, "No dedicated analyzer for " + currentLanguage + " yet.", "A language-specific analyzer can be added later.");
    }
    showDebugResults(issues);
}

function checkBrackets(code, addError) {
    const stack = [], pairs = {")":"(", "}":"{", "]":"["};
    let quote = null, line = 1, comment = false;
    for (let i=0; i<code.length; i++) {
        const ch = code[i], next = code[i+1];
        if (ch === "\n") { line++; comment = false; continue; }
        if (comment) continue;
        if (!quote && ch === "/" && next === "/") { comment = true; i++; continue; }
        if (quote) { if (ch === quote && code[i-1] !== "\\") quote = null; continue; }
        if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
        if ("({[".includes(ch)) stack.push({char:ch,line});
        else if (")]}" .includes(ch)) {
            if (!stack.length || stack[stack.length-1].char !== pairs[ch])
                addError(line, "Unexpected closing bracket: " + ch, "Check the matching opening bracket.");
            else stack.pop();
        }
    }
    stack.forEach(item => addError(item.line, "Missing closing bracket for " + item.char, "Add the matching closing bracket."));
    if (quote) addError(line, "Unclosed string.", "Add the missing closing quotation mark.");
}

function getJsonErrorLine(message, code) {
    const match = message.match(/position\s+(\d+)/i);
    return match ? code.slice(0, Number(match[1])).split("\n").length : 1;
}

function showDebugResults(issues) {
    const container = document.getElementById("debugResults");
    container.innerHTML = "";
    if (!issues.length) {
        const success = document.createElement("div");
        success.className = "project";
        success.textContent = "✅ No obvious problems detected.";
        container.appendChild(success);
        return;
    }
    issues.forEach(problem => {
        const div = document.createElement("div");
        div.className = "error";
        const title = document.createElement("b");
        title.textContent = "⚠ Line " + problem.line;
        const message = document.createElement("p");
        message.textContent = problem.message;
        const fix = document.createElement("p");
        fix.textContent = "💡 Suggested fix: " + problem.fix;
        div.append(title,message,fix);
        container.appendChild(div);
    });
}

function copyEditorToDebugger() {
    document.getElementById("debugCode").value = editor.value;
}
function sendDebuggerCodeToEditor() {
    editor.value = document.getElementById("debugCode").value;
    document.getElementById("filename").value = "Debugged Script";
    openTool("editor");
}

// Runner
function renderRunnerProjects() {
    const container = document.getElementById("runnerProjects");
    container.innerHTML = "";
    if (!savedProjects.length) { container.textContent = "No saved scripts."; return; }
    savedProjects.forEach(project => {
        const row = document.createElement("div");
        row.className = "project";
        const label = document.createElement("span");
        label.textContent = `${project.name} (${project.language || "Experiment"})`;
        const run = document.createElement("button");
        run.textContent = "▶ Run";
        run.onclick = () => {
            try {
                document.getElementById("runnerOutput").textContent =
                    executeCode(project.code || "", project.language || "Experiment");
            } catch (error) {
                document.getElementById("runnerOutput").textContent = "ERROR: " + error.message;
            }
        };
        row.append(label,run);
        container.appendChild(row);
    });
}

// In-app browser
function openWebsiteFromHome() {
    const input = document.getElementById("homeUrl");
    const original = input.value.trim();
    if (!original) return;
    let address = original;
    if (!/^https?:\/\//i.test(address)) address = "https://" + address;
    try {
        const parsed = new URL(address);
        if (!["http:","https:"].includes(parsed.protocol)) throw new Error("Unsupported protocol");
        address = parsed.href;
    } catch {
        address = "https://www.google.com/search?q=" + encodeURIComponent(original);
    }
    let title = "Website";
    try { title = new URL(address).hostname.replace(/^www\./,""); } catch {}
    openWebsite(title,address);
    input.value = "";
}

function openWebsite(name,url) {
    const id = "website-" + (++websiteCounter);
    websiteTabs[id] = {name,url};

    const page = document.createElement("section");
    page.id = id;
    page.className = "page website-page";

    const toolbar = document.createElement("div");
    toolbar.className = "browser-toolbar";

    const back = document.createElement("button");
    back.className = "secondary"; back.textContent = "←"; back.title = "Back";
    const forward = document.createElement("button");
    forward.className = "secondary"; forward.textContent = "→"; forward.title = "Forward";
    const reload = document.createElement("button");
    reload.className = "secondary"; reload.textContent = "↻"; reload.title = "Reload";
    const address = document.createElement("input");
    address.className = "browser-address"; address.value = url; address.spellcheck = false;
    const go = document.createElement("button");
    go.textContent = "Go";

    const view = document.createElement("webview");
    view.className = "browser-view";
    view.setAttribute("src",url);
    view.setAttribute("partition","persist:experiment-browser");
    view.setAttribute("allowpopups","false");

    function navigate() {
        let target = address.value.trim();
        if (!target) return;
        if (!/^https?:\/\//i.test(target)) target = "https://" + target;
        try {
            const parsed = new URL(target);
            if (!["http:","https:"].includes(parsed.protocol)) throw new Error("Invalid protocol");
            view.loadURL(parsed.href);
        } catch {
            view.loadURL("https://www.google.com/search?q=" + encodeURIComponent(address.value.trim()));
        }
    }

    back.onclick = () => { if (view.canGoBack()) view.goBack(); };
    forward.onclick = () => { if (view.canGoForward()) view.goForward(); };
    reload.onclick = () => view.reload();
    go.onclick = navigate;
    address.addEventListener("keydown", event => { if (event.key === "Enter") navigate(); });

    const splitColorFallback = () => {
        const styles = getComputedStyle(document.documentElement);
        return styles.getPropertyValue("--theme-accent").trim() || styles.getPropertyValue("--accent").trim() || "#7785ff";
    };
    const updateSplitWebsiteColor = async () => {
        const workspace = document.getElementById("workspace");
        if (!workspace) return;
        const themeColor = splitColorFallback();
        let websiteColor = "";
        try {
            // Read only public theme metadata and computed page background from the guest.
            // If the guest blocks access or has no useful color, keep the neutral fallback.
            const colors = await view.executeJavaScript(
                "(() => { const meta = document.querySelector('meta[name=theme-color]'); const body = document.body ? getComputedStyle(document.body).backgroundColor : ''; const root = getComputedStyle(document.documentElement).backgroundColor; return { meta: meta ? meta.content : '', bg: body && body !== 'rgba(0, 0, 0, 0)' ? body : root }; })()",
                true
            );
            const valid = value => /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(value || "").trim()) || /^rgba?\(/i.test(String(value || "").trim());
            websiteColor = valid(colors && colors.meta) ? colors.meta : (valid(colors && colors.bg) && !/rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/i.test(colors.bg) ? colors.bg : "");
        } catch (error) {
            console.debug("Website theme color unavailable; using fallback.", error);
        }
        workspace.style.setProperty("--split-site-color", websiteColor || "#526078");
        workspace.style.setProperty("--split-theme-color", themeColor);
    };
    view.addEventListener("dom-ready", updateSplitWebsiteColor);
    view.addEventListener("did-stop-loading", updateSplitWebsiteColor);
    view.addEventListener("did-navigate", event => { address.value = event.url; updateSplitWebsiteColor(); });
    view.addEventListener("did-navigate-in-page", event => { address.value = event.url; updateSplitWebsiteColor(); });
    page.__refreshSplitWebsiteColor = updateSplitWebsiteColor;
    if (!window.__devWebSplitThemeObserver) {
        window.__devWebSplitThemeObserver = new MutationObserver(() => {
            document.querySelectorAll(".website-page").forEach(browserPage => {
                if (browserPage.__refreshSplitWebsiteColor) browserPage.__refreshSplitWebsiteColor();
            });
        });
        window.__devWebSplitThemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style"] });
    }
    view.addEventListener("did-fail-load", event => {
        if (event.errorCode !== -3) console.warn("Navigation failed:",event.errorDescription);
    });
    view.addEventListener("new-window", event => {
        if (event.url && /^https?:\/\//i.test(event.url)) {
            let title = "Website";
            try { title = new URL(event.url).hostname.replace(/^www\./,""); } catch {}
            openWebsite(title,event.url);
        }
    });

    toolbar.append(back,forward,reload,address,go);
    page.append(toolbar,view);
    const themeObserver = new MutationObserver(() => {
        const workspace = document.getElementById("workspace");
        if (workspace) {
            const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || (document.documentElement.dataset.theme === "light" ? "#5865f2" : "#a855f7");
            workspace.style.setProperty("--split-theme-color", accent);
        }
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.querySelector("main").appendChild(page);
    showPage(id);
}


function generateJavaPack() {
  const format = Math.max(1, Number(document.getElementById("packFormat").value) || 1);
  document.getElementById("mcOutput").value = JSON.stringify({pack:{pack_format:format,description:"My Minecraft Resource Pack"}},null,2);
}
function generateBedrockManifest() {
  const name = document.getElementById("addonName").value.trim() || "My Add-on";
  const version = (document.getElementById("addonVersion").value.trim() || "1.0.0").split(".").map(n=>Math.max(0,Number(n)||0));
  while(version.length<3) version.push(0);
  const type = document.getElementById("addonType").value;
  const manifest = {format_version:2,header:{name,description:name+" created with Dev Web",uuid:crypto.randomUUID(),version:version.slice(0,3),min_engine_version:[1,20,0]},modules:[{type,uuid:crypto.randomUUID(),version:version.slice(0,3)}]};
  document.getElementById("mcOutput").value=JSON.stringify(manifest,null,2);
}
async function copyMcOutput() {
  const value=document.getElementById("mcOutput").value;
  if(!value) return;
  try { await navigator.clipboard.writeText(value); alert("Generated file copied."); }
  catch { alert("Clipboard access is unavailable. Select and copy the text manually."); }
}
function sendMcOutputToEditor() {
  const output=document.getElementById("mcOutput").value;
  if(!output) return;
  editor.value=output;
  document.getElementById("filename").value="Minecraft metadata";
  openTool("editor");
}
function setupTooltips() {
  const selector = "button, .card, .logo, #addTab";
  document.querySelectorAll(selector).forEach(el => {
    if (!el.dataset.tooltip) {
      const label = (el.getAttribute("aria-label") || el.innerText || el.title || "").trim().replace(/\s+/g, " ");
      if (label) el.dataset.tooltip = label.length > 90 ? label.slice(0, 87) + "…" : label;
    }
  });

  if (document.documentElement.dataset.smartTooltipsReady === "true") return;
  document.documentElement.dataset.smartTooltipsReady = "true";

  const tip = document.createElement("div");
  tip.className = "dev-tooltip";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  let activeTarget = null;

  function placeTooltip(target) {
    const gap = 10;
    const margin = 8;
    const rect = target.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    tip.style.left = "0px";
    tip.style.top = "0px";
    tip.style.width = "max-content";
    tip.style.maxWidth = Math.max(80, viewportW - margin * 2) + "px";
    tip.style.maxHeight = Math.max(60, viewportH - margin * 2) + "px";
    tip.style.overflowY = "auto";
    tip.style.visibility = "hidden";
    tip.style.display = "block";

    const natural = tip.getBoundingClientRect();
    const width = Math.min(natural.width, viewportW - margin * 2);
    const height = Math.min(natural.height, viewportH - margin * 2);
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const candidates = [
      { name: "top", x: centerX - width / 2, y: rect.top - height - gap },
      { name: "bottom", x: centerX - width / 2, y: rect.bottom + gap },
      { name: "top-right", x: rect.right + gap, y: rect.top - height - gap },
      { name: "top-left", x: rect.left - width - gap, y: rect.top - height - gap },
      { name: "right", x: rect.right + gap, y: centerY - height / 2 },
      { name: "left", x: rect.left - width - gap, y: centerY - height / 2 },
      { name: "bottom-right", x: rect.right + gap, y: rect.bottom + gap },
      { name: "bottom-left", x: rect.left - width - gap, y: rect.bottom + gap }
    ];

    const targetAncestors = new Set();
    for (let node = target; node; node = node.parentElement) targetAncestors.add(node);

    function fitsViewport(p) {
      return p.x >= margin && p.y >= margin &&
        p.x + width <= viewportW - margin &&
        p.y + height <= viewportH - margin;
    }

    // A position is clear only when its sampled points hit the target or
    // one of the target's own ancestors. Other controls, tabs and views block it.
    function isUncovered(p) {
      const points = [
        [p.x + 3, p.y + 3],
        [p.x + width / 2, p.y + 3],
        [p.x + width - 3, p.y + 3],
        [p.x + 3, p.y + height / 2],
        [p.x + width / 2, p.y + height / 2],
        [p.x + width - 3, p.y + height / 2],
        [p.x + 3, p.y + height - 3],
        [p.x + width / 2, p.y + height - 3],
        [p.x + width - 3, p.y + height - 3]
      ];
      tip.style.visibility = "hidden";
      const clear = points.every(([x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return !hit || targetAncestors.has(hit);
      });
      tip.style.visibility = "visible";
      return clear;
    }

    const chosen = candidates.find(p => fitsViewport(p) && isUncovered(p));
    if (chosen) {
      tip.style.width = "max-content";
      tip.style.maxWidth = Math.max(80, viewportW - margin * 2) + "px";
      tip.style.maxHeight = Math.max(60, viewportH - margin * 2) + "px";
      tip.style.left = chosen.x + "px";
      tip.style.top = chosen.y + "px";
      tip.style.visibility = "visible";
      return;
    }

    // If every full-size position is blocked, choose the nearest direction
    // and resize the tooltip to the free viewport area in that direction.
    const direction = candidates.find(p => fitsViewport(p)) || candidates[0];
    const x = Math.max(margin, Math.min(viewportW - margin - 80, direction.x));
    const y = Math.max(margin, Math.min(viewportH - margin - 60, direction.y));
    const availableW = Math.max(80, viewportW - margin - x);
    const availableH = Math.max(60, viewportH - margin - y);
    tip.style.width = Math.min(260, availableW) + "px";
    tip.style.maxWidth = Math.min(260, availableW) + "px";
    tip.style.maxHeight = availableH + "px";
    tip.style.left = x + "px";
    tip.style.top = y + "px";
    tip.style.visibility = "visible";
  }
  function showTooltip(target) {
    if (!target || !target.dataset.tooltip || document.documentElement.classList.contains("tooltips-disabled")) return;
    activeTarget = target;
    tip.textContent = target.dataset.tooltip;
    tip.style.display = "block";
    requestAnimationFrame(() => {
      if (activeTarget === target) placeTooltip(target);
    });
  }
  function hideTooltip(target) {
    if (target && activeTarget !== target) return;
    activeTarget = null;
    tip.style.display = "none";
  }

  document.addEventListener("pointerover", event => {
    const target = event.target.closest && event.target.closest(selector + ", [data-tooltip]");
    if (target && target.dataset.tooltip && target !== activeTarget) showTooltip(target);
  });
  document.addEventListener("pointerout", event => {
    const target = event.target.closest && event.target.closest("[data-tooltip]");
    if (target && !target.contains(event.relatedTarget)) hideTooltip(target);
  });
  document.addEventListener("focusin", event => {
    const target = event.target.closest && event.target.closest("[data-tooltip]");
    if (target) showTooltip(target);
  });
  document.addEventListener("focusout", event => {
    const target = event.target.closest && event.target.closest("[data-tooltip]");
    if (target) hideTooltip(target);
  });
  window.addEventListener("resize", () => activeTarget && placeTooltip(activeTarget));
  window.addEventListener("scroll", () => activeTarget && placeTooltip(activeTarget), true);
}


function getToolText(id) {
  const el=document.getElementById(id);
  return el ? (("value" in el) ? el.value : el.textContent) : "";
}
async function copyToolText(id) {
  const value=getToolText(id);
  if(!value || /appear here|waiting for/i.test(value)) return;
  try { await navigator.clipboard.writeText(value); }
  catch { alert("Clipboard access is unavailable. Select and copy the text manually."); }
}
function formatJsonTool() {
  const input=document.getElementById("jsonInput").value;
  const status=document.getElementById("jsonStatus");
  try {
    document.getElementById("jsonOutput").value=JSON.stringify(JSON.parse(input),null,2);
    status.textContent="✓ Valid JSON — formatted successfully.";
    status.className="tool-status success";
  } catch(error) {
    status.textContent="✕ JSON error: "+error.message;
    status.className="tool-status error-text";
  }
}
function minifyJsonTool() {
  try {
    document.getElementById("jsonOutput").value=JSON.stringify(JSON.parse(document.getElementById("jsonInput").value));
    document.getElementById("jsonStatus").textContent="✓ JSON minified.";
    document.getElementById("jsonStatus").className="tool-status success";
  } catch(error) {
    document.getElementById("jsonStatus").textContent="✕ JSON error: "+error.message;
    document.getElementById("jsonStatus").className="tool-status error-text";
  }
}
function generateToolUuid() {
  const id=crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==="x"?r:(r&3|8)).toString(16);});
  document.getElementById("uuidOutput").textContent=id;
}
function buildGiveCommand() {
  const item=document.getElementById("giveItem").value.trim();
  const count=Math.max(1,Math.min(64,Number(document.getElementById("giveCount").value)||1));
  const target=document.getElementById("giveTarget").value;
  if(!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/i.test(item)) {
    document.getElementById("giveOutput").textContent="Enter a valid namespaced item ID, e.g. minecraft:diamond.";
    return;
  }
  document.getElementById("giveOutput").textContent="/give "+target+" "+item+" "+count;
}
function convertHexColor() {
  const hex=document.getElementById("hexColor").value.trim().replace(/^#/,"");
  if(!/^[0-9a-f]{6}$/i.test(hex)) {
    document.getElementById("colorOutput").textContent="Enter a six-digit hex colour, e.g. #5865F2.";
    return;
  }
  const rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
  document.getElementById("colorOutput").textContent="RGB: "+rgb.join(", ")+"\nCSS: rgb("+rgb.join(", ")+")";
  document.getElementById("colorPreview").style.background="#"+hex;
}
function makePackTree() {
  const raw=document.getElementById("packNamespace").value.trim().toLowerCase();
  const ns=raw.replace(/[^a-z0-9_-]/g,"_") || "my_pack";
  document.getElementById("packTree").textContent="my_resource_pack/\n├─ pack.mcmeta\n└─ assets/\n   └─ "+ns+"/\n      ├─ textures/\n      │  ├─ block/\n      │  └─ item/\n      ├─ models/\n      │  ├─ block/\n      │  └─ item/\n      ├─ blockstates/\n      ├─ lang/\n      └─ sounds/";
}

// Load published releases and pre-releases from the public GitHub API.
let releasesLoaded = false;
let releaseLoadPromise = null;
let cachedReleases = [];

function createReleaseCard(release, compact = false) {
    const card = document.createElement("article");
    card.className = "release-item";
    if (release.prerelease) card.classList.add("is-prerelease");

    const top = document.createElement("div");
    top.className = "release-heading";
    const heading = document.createElement("h3");
    heading.textContent = release.name || release.tag_name || "Untitled release";
    top.appendChild(heading);
    if (release.prerelease) {
        const badge = document.createElement("span");
        badge.className = "release-badge prerelease-badge";
        badge.textContent = "Pre-release";
        top.appendChild(badge);
    } else if (release.draft) {
        const badge = document.createElement("span");
        badge.className = "release-badge";
        badge.textContent = "Draft";
        top.appendChild(badge);
    }
    const info = document.createElement("p");
    info.className = "muted release-meta";
    const dateValue = release.published_at || release.created_at;
    const dateText = dateValue ? new Date(dateValue).toLocaleDateString() : "Date unavailable";
    info.textContent = release.tag_name + " · " + dateText;

    const notes = document.createElement("div");
    notes.className = "release-notes";
    notes.textContent = release.body || "No changelog was added for this release.";

    const downloadsTitle = document.createElement("h4");
    downloadsTitle.textContent = "Downloads";
    const downloads = document.createElement("div");
    downloads.className = "release-downloads";
    const assets = (release.assets || []).filter(asset => {
        const name = (asset.name || "").toLowerCase();
        return /\.(exe|dmg|deb|appimage|msi|pkg|zip|7z|tar\.gz)$/i.test(name);
    });
    if (!assets.length) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "No desktop downloads are attached to this release.";
        downloads.appendChild(empty);
    } else {
        assets.forEach(asset => {
            const file = (asset.name || "").toLowerCase();
            let platform = "Other";
            if (file.includes("windows") || file.endsWith(".exe") || file.endsWith(".msi")) platform = "Windows";
            else if (file.includes("macos") || file.endsWith(".dmg") || file.endsWith(".pkg")) platform = "macOS";
            else if (file.includes("linux") || file.endsWith(".appimage") || file.endsWith(".deb")) platform = "Linux";
            const link = document.createElement("a");
            link.className = "download-link";
            link.href = asset.browser_download_url;
            link.setAttribute("download", asset.name);
            link.setAttribute("aria-label", "Download " + asset.name);
            const name = document.createElement("strong");
            name.textContent = "↓ " + platform + " · " + asset.name;
            const size = document.createElement("span");
            size.className = "muted";
            size.textContent = asset.size ? (asset.size / 1048576).toFixed(1) + " MB" : "Download";
            link.append(name, size);
            downloads.appendChild(link);
        });
    }
    card.append(top, info, notes, downloadsTitle, downloads);
    if (!compact && release.html_url) {
        const tag = document.createElement("p");
        tag.className = "muted release-tag";
        tag.textContent = "Version " + release.tag_name;
        card.appendChild(tag);
    }
    return card;
}

function renderReleaseMessage(container, message) {
    container.replaceChildren();
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = message;
    container.appendChild(p);
}

async function loadReleases() {
    if (releasesLoaded) {
        renderAllReleases();
        return;
    }
    if (releaseLoadPromise) return releaseLoadPromise;
    const latest = document.getElementById("latestRelease");
    const prerelease = document.getElementById("latestPrerelease");
    const allList = document.getElementById("allReleaseList");
    releaseLoadPromise = (async () => {
        try {
            const response = await fetch("https://api.github.com/repos/GGXPlayer/DevWeb/releases?per_page=100", {
                headers: { "Accept": "application/vnd.github+json" }
            });
            if (!response.ok) throw new Error("GitHub returned " + response.status);
            cachedReleases = await response.json();
            const published = cachedReleases.filter(release => !release.draft);
            const stable = published.find(release => !release.prerelease);
            const previous = published.filter(release => !release.prerelease && (!stable || release.tag_name !== stable.tag_name)).slice(0, 2);
            const versionLine = document.getElementById("latestReleaseVersion");
            const recent = document.getElementById("recentReleases");
            if (versionLine) {
                versionLine.replaceChildren();
                const strong = document.createElement("strong");
                strong.textContent = "Latest version: " + (stable ? (stable.tag_name || stable.name || "Unknown") : "Not available");
                versionLine.appendChild(strong);
            }
            if (latest) {
                latest.replaceChildren();
                if (stable) latest.appendChild(createReleaseCard(stable, true));
                else renderReleaseMessage(latest, "No stable releases have been published yet.");
            }
            if (recent) {
                recent.replaceChildren();
                if (previous.length) previous.forEach(release => recent.appendChild(createReleaseCard(release, true)));
                else renderReleaseMessage(recent, "There are no earlier stable releases yet.");
            }
            if (prerelease) {
                prerelease.replaceChildren();
                const preview = published.find(release => release.prerelease);
                if (preview) prerelease.appendChild(createReleaseCard(preview, true));
                else renderReleaseMessage(prerelease, "There are no published pre-releases right now.");
            }
            releasesLoaded = true;
            renderAllReleases();
        } catch (error) {
            const message = "Could not load release information: " + error.message + ". Please try again later.";
            if (latest) renderReleaseMessage(latest, message);
            if (prerelease) renderReleaseMessage(prerelease, message);
            if (allList) renderReleaseMessage(allList, message);
        } finally {
            releaseLoadPromise = null;
        }
    })();
    return releaseLoadPromise;
}

function renderAllReleases() {
    const list = document.getElementById("allReleaseList");
    if (!list || !releasesLoaded) return;
    list.replaceChildren();
    const published = cachedReleases.filter(release => !release.draft);
    if (!published.length) {
        renderReleaseMessage(list, "No releases have been published yet.");
        return;
    }
    published.forEach(release => list.appendChild(createReleaseCard(release)));
}


// Start up
applyTheme();
applyEditorSettings();
if(window.matchMedia)window.matchMedia("(prefers-color-scheme: light)").addEventListener("change",()=>{if(appSettings.theme==="system")applyTheme();});
renderProjects();
initializeWorkspace();
renderTabs();
showPage("home");
initializeClock();
setupTooltips();
initializeUpdater();
syncSettingsControls();
if(!appSettings.tooltips)document.querySelectorAll("[data-tooltip]").forEach(el=>el.classList.add("tooltips-disabled"));


// Desktop-only update controls. The website build does not expose the updater bridge.
function setUpdaterStatus(message) {
    const status = document.getElementById("updaterStatus");
    if (status) status.textContent = message || "Update status unavailable.";
}
function updateUpdaterButtons(state) {
    const download = document.getElementById("downloadUpdateButton");
    const install = document.getElementById("installUpdateButton");
    const check = document.getElementById("checkUpdateButton");
    if (download) download.hidden = state !== "available";
    if (install) install.hidden = state !== "downloaded";
    if (check) check.disabled = ["checking", "downloading", "installing"].includes(state);
}
async function checkDevWebUpdate() {
    if (!window.devWebUpdater) {
        setUpdaterStatus("Open the installed Windows desktop app to use in-app updates.");
        return;
    }
    updateUpdaterButtons("checking");
    const selector = document.getElementById("updateVersionSelect");
    try {
        const result = await window.devWebUpdater.checkForUpdates(selector && selector.value ? selector.value : undefined);
        if (result && result.status === "available") updateUpdaterButtons("available");
        else updateUpdaterButtons(result && result.status ? result.status : "error");
        if (result && result.message) setUpdaterStatus(result.message);
    } catch (error) {
        updateUpdaterButtons("error");
        setUpdaterStatus("Could not check for updates: " + error.message);
    }
}
async function downloadDevWebUpdate() {
    if (!window.devWebUpdater) return;
    updateUpdaterButtons("downloading");
    try {
        const result = await window.devWebUpdater.downloadUpdate();
        updateUpdaterButtons(result && result.status ? result.status : "error");
        if (result && result.message) setUpdaterStatus(result.message);
    } catch (error) {
        updateUpdaterButtons("error");
        setUpdaterStatus("Download failed: " + error.message);
    }
}
async function installDevWebUpdate() {
    if (!window.devWebUpdater) return;
    try {
        const result = await window.devWebUpdater.installUpdate();
        if (result && result.status === "error") {
            updateUpdaterButtons("error");
            setUpdaterStatus(result.message || "The update could not be started.");
        }
    } catch (error) {
        updateUpdaterButtons("error");
        setUpdaterStatus("Could not start the installer: " + error.message);
    }
}
function initializeUpdater() {
    if (!window.devWebUpdater) return;
    const selector = document.getElementById("updateVersionSelect");
    if (selector && window.devWebUpdater.listReleases) {
        window.devWebUpdater.listReleases().then(releases => {
            (releases || []).forEach(release => {
                const option = document.createElement("option");
                option.value = release.tag;
                option.textContent = (release.name || release.tag) + " · " + release.tag;
                selector.appendChild(option);
            });
        });
    }
    window.devWebUpdater.onStatus(payload => {
        setUpdaterStatus(payload.message);
        updateUpdaterButtons(payload.status);
    });
}


// Small home-screen Easter egg.
function launchConfetti(){
  const colors=["#7785ff","#25b99a","#ffca66","#ff6b9a","#67e8f9","#b66cff"];
  const layer=document.createElement("div");
  layer.className="confetti-layer";
  layer.setAttribute("aria-hidden","true");
  for(let i=0;i<48;i++){
    const piece=document.createElement("span");
    piece.className="confetti-piece";
    piece.style.left=(Math.random()*100)+"%";
    piece.style.background=colors[i%colors.length];
    piece.style.setProperty("--fall", (650+Math.random()*850)+"ms");
    piece.style.setProperty("--drift", (Math.random()*180-90)+"px");
    piece.style.setProperty("--spin", (Math.random()*720-360)+"deg");
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  window.setTimeout(()=>layer.remove(),1700);
}

/* DevWeb Messages client: shared by desktop and mobile renderers. */
let activeMessageConversation=null, activeMessageUser=null, messageRefreshTimer=null;
const messageEl=id=>document.getElementById(id);
function messageNotice(text,isError=false){const n=messageEl("messagesNotice");if(n){n.textContent=text;n.classList.toggle("error-text",!!isError);}}
function messageItem(title,detail,actions=[]){const item=document.createElement("div");item.className="messages-entry";const main=document.createElement("div");const strong=document.createElement("strong");strong.textContent=title;main.appendChild(strong);if(detail){const small=document.createElement("small");small.textContent=detail;main.appendChild(small);}item.appendChild(main);actions.forEach(a=>{const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=a.label;b.onclick=a.run;item.appendChild(b);});return item;}
async function loadDevWebMessages(){if(!window.devWebMessagesReady||!window.devWebMessagesReady()){messageNotice("Sign in to use Messages. Your conversations are private to their members.");return;}messageNotice("Messages connected. Search usernames to add friends.");try{const [friends,requests,conversations]=await Promise.all([window.devWebMessagesCall("devweb_list_friends"),window.devWebMessagesCall("devweb_list_friend_requests"),window.devWebMessagesCall("devweb_list_conversations")]);const f=messageEl("messageFriends"),r=messageEl("messageRequests"),c=messageEl("messageConversations");f.replaceChildren();r.replaceChildren();c.replaceChildren();if(!friends.length)f.textContent="No friends yet.";friends.forEach(person=>f.appendChild(messageItem("@"+person.username,"Friend",[{label:"Chat",run:()=>openDevWebDirect(person.user_id,person.username)},{label:"Block",run:()=>blockDevWebUser(person.user_id,person.username)}])));if(!requests.length)r.textContent="No pending requests.";requests.forEach(req=>{const acts=req.direction==="received"?[{label:"Accept",run:()=>respondDevWebRequest(req.request_id,true)},{label:"Decline",run:()=>respondDevWebRequest(req.request_id,false)}]:[];r.appendChild(messageItem("@"+req.username,req.direction==="received"?"Wants to be friends":"Request sent",acts));});if(!conversations.length)c.textContent="No conversations yet.";conversations.forEach(conv=>{const names=(conv.members||[]).filter(m=>m.user_id!==window.__devWebMessageMe).map(m=>"@"+m.username);const title=conv.kind==="group"?(conv.title||"Group"):names[0]||"Private chat";c.appendChild(messageItem(title,conv.last_message||"No messages yet",[{label:"Open",run:()=>openDevWebConversation(conv,title)}]));});window.__devWebMessageFriends=friends;}catch(e){messageNotice("Messages could not load: "+e.message,true);}}
async function searchMessageUsers(){const input=messageEl("messageSearch"),out=messageEl("messageSearchResults");if(!input||!out)return;const q=input.value.trim();out.replaceChildren();if(q.length<2){out.textContent="Enter at least 2 characters.";return;}out.textContent="Searching users…";try{const users=await window.devWebMessagesCall("devweb_search_users",{search_prefix:q});if(!users.length){out.textContent="No matching users.";return;}out.replaceChildren();users.forEach(person=>out.appendChild(messageItem("@"+person.username,"DevWeb user",[{label:"Add friend",run:()=>sendDevWebFriendRequest(person.user_id)}])));}catch(e){out.textContent="Search unavailable: "+e.message;}}
async function sendDevWebFriendRequest(id){try{const result=await window.devWebMessagesCall("devweb_send_friend_request",{target_user:id});messageNotice(result==="sent"?"Friend request sent. It now appears under Friend requests.":result==="already_friends"?"You are already friends.":"A request is already pending.");await loadDevWebMessages();}catch(e){messageNotice(e.message,true);}}
async function respondDevWebRequest(id,accept){try{await window.devWebMessagesCall("devweb_respond_friend_request",{request_id:id,accept_request:accept});await loadDevWebMessages();messageNotice(accept?"Friend request accepted.":"Friend request declined.");}catch(e){messageNotice(e.message,true);}}
async function openDevWebDirect(id,username){try{const cid=await window.devWebMessagesCall("devweb_create_direct_conversation",{target_user:id});openDevWebConversation({conversation_id:cid,kind:"direct",members:[{user_id:id,username}]}, "@"+username);}catch(e){messageNotice(e.message,true);}}
async function openDevWebConversation(conv,title){activeMessageConversation=conv.conversation_id;activeMessageUser=conv.kind==="direct"?(conv.members||[]).find(m=>m.user_id!==window.__devWebMessageMe)?.user_id:null;messageEl("messageChatTitle").textContent=title;messageEl("messageChatSubtitle").textContent=conv.kind==="group"?"Group conversation":"Private conversation";messageEl("messageComposer").disabled=false;messageEl("messageSendButton").disabled=false;messageEl("messageBlockButton").hidden=!activeMessageUser;await refreshDevWebMessageHistory();}
async function refreshDevWebMessageHistory(){if(!activeMessageConversation)return;try{const rows=await window.devWebMessagesSelect(activeMessageConversation),box=messageEl("messageHistory");box.replaceChildren();if(!rows.length){box.textContent="No messages yet. Say hello!";return;}rows.forEach(row=>{const bubble=document.createElement("div");bubble.className="message-bubble"+(row.sender_id===window.__devWebMessageMe?" mine":"");const body=document.createElement("p");body.textContent=row.body;const time=document.createElement("small");time.textContent=new Date(row.created_at).toLocaleString();bubble.append(body,time);box.appendChild(bubble);});box.scrollTop=box.scrollHeight;}catch(e){messageNotice("Could not load messages: "+e.message,true);}}
async function sendDevWebMessage(event){event.preventDefault();const input=messageEl("messageComposer"),body=input.value.trim();if(!activeMessageConversation||!body)return;input.disabled=true;try{await window.devWebMessagesSend(activeMessageConversation,body);input.value="";await refreshDevWebMessageHistory();}catch(e){messageNotice(e.message,true);}finally{input.disabled=false;input.focus();}}
async function blockDevWebUser(id,username){if(!confirm("Block @"+username+"? They will no longer be able to contact you through DevWeb."))return;try{await window.devWebMessagesCall("devweb_block_user",{target_user:id});messageNotice("@"+username+" has been blocked.");activeMessageConversation=null;await loadDevWebMessages();}catch(e){messageNotice(e.message,true);}}
async function blockCurrentMessageUser(){if(activeMessageUser)await blockDevWebUser(activeMessageUser,messageEl("messageChatTitle").textContent.replace(/^@/,""));}
async function createMessageGroup(){const names=prompt("Enter the exact usernames of at least two friends, separated by commas.");if(!names)return;const selected=(window.__devWebMessageFriends||[]).filter(p=>names.split(",").some(n=>n.trim().replace(/^@/,"").toLowerCase()===p.username.toLowerCase()));if(selected.length<2){messageNotice("Choose at least two existing friends by exact username.",true);return;}const title=prompt("Group name?");if(!title)return;try{const id=await window.devWebMessagesCall("devweb_create_group_conversation",{group_title:title,member_ids:selected.map(p=>p.user_id)});await loadDevWebMessages();openDevWebConversation({conversation_id:id,kind:"group",members:selected},title);}catch(e){messageNotice(e.message,true);}}
async function initializeDevWebMessages(){if(!messageEl("messages"))return;const searchInput=messageEl("messageSearch");if(searchInput)searchInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();searchMessageUsers();}});try{window.__devWebMessageMe=await window.devWebMessagesUser();if(window.__devWebMessageMe){await loadDevWebMessages();startDevWebNotificationPolling();if(messageRefreshTimer)clearInterval(messageRefreshTimer);messageRefreshTimer=setInterval(refreshDevWebMessageHistory,5000);}}catch(e){messageNotice(e.message,true);}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initializeDevWebMessages,{once:true});else initializeDevWebMessages();
window.addEventListener("devweb-auth-state",event=>{window.__devWebMessageMe=event.detail&&event.detail.userId||null;if(!window.__devWebMessageMe){activeMessageConversation=null;if(messageRefreshTimer)clearInterval(messageRefreshTimer);messageRefreshTimer=null;if(devWebNotificationTimer)clearInterval(devWebNotificationTimer);devWebNotificationTimer=null;const input=messageEl("messageComposer"),send=messageEl("messageSendButton");if(input)input.disabled=true;if(send)send.disabled=true;messageNotice("Sign in to use Messages. Your conversations are private to their members.");return;}initializeDevWebMessages();});



/* Browser notifications for new messages and incoming friend requests.
   Notifications work while DevWeb is open; background push needs a push service. */
let devWebNotificationTimer=null, devWebNotificationPrimed=false;
const devWebSeenMessages=new Set(), devWebSeenRequests=new Set();
function devWebNotificationsEnabled(){return localStorage.getItem("devWebNotifications")==="on";}
function ensureDevWebNotificationControl(){
 const notice=messageEl("messagesNotice");if(!notice||messageEl("devWebNotificationsControl"))return;
 const wrap=document.createElement("div");wrap.style.cssText="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0;";
 const button=document.createElement("button");button.id="devWebNotificationsControl";button.type="button";button.className="secondary";
 const status=document.createElement("small");status.id="devWebNotificationsStatus";
 const update=()=>{button.textContent=devWebNotificationsEnabled()?"Turn notifications off":"Enable notifications";status.textContent=devWebNotificationsEnabled()?"Notifications enabled":("Notification permission: "+(("Notification" in window)?Notification.permission:"not supported"));};
 button.addEventListener("click",async()=>{
  if(devWebNotificationsEnabled()){localStorage.setItem("devWebNotifications","off");update();return;}
  if(!("Notification" in window)){status.textContent="This browser does not support notifications.";return;}
  try{const permission=await Notification.requestPermission();if(permission==="granted"){localStorage.setItem("devWebNotifications","on");status.textContent="Notifications enabled for messages and friend requests.";}else{status.textContent="Notifications were not allowed. Enable them in browser settings.";}update();}catch(e){status.textContent="Could not enable notifications: "+e.message;}
 });
 wrap.append(button,status);notice.insertAdjacentElement("afterend",wrap);update();
}
function showDevWebNotification(title,body,tag){
 if(!devWebNotificationsEnabled())return;
 const focused=!document.hidden&&document.hasFocus();
 if(focused){
  let host=document.getElementById("devWebToastHost");
  if(!host){
   host=document.createElement("div");host.id="devWebToastHost";
   host.style.cssText="position:fixed;z-index:100000;right:18px;bottom:max(18px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;width:min(360px,calc(100vw - 28px));pointer-events:none;";
   document.body.appendChild(host);
  }
  const toast=document.createElement("div");
  toast.style.cssText="pointer-events:auto;display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border:1px solid var(--border-color,#454b5a);border-radius:14px;background:var(--panel-glass,#20232a);color:var(--text,#fff);box-shadow:0 12px 36px #0008;animation:devWebToastIn .2s ease-out;";
  toast.setAttribute("role","status");
  const copy=document.createElement("div");copy.style.cssText="min-width:0;flex:1;";
  const heading=document.createElement("strong");heading.textContent=title;heading.style.display="block";
  const detail=document.createElement("div");detail.textContent=body;detail.style.cssText="font-size:.92em;opacity:.85;overflow-wrap:anywhere;margin-top:3px;";
  copy.append(heading,detail);
  const close=document.createElement("button");close.type="button";close.textContent="×";close.setAttribute("aria-label","Dismiss notification");close.style.cssText="padding:0 4px;background:transparent;border:0;font-size:22px;line-height:1;";
  close.addEventListener("click",()=>toast.remove());
  toast.append(copy,close);
  toast.addEventListener("click",event=>{if(event.target===close)return;window.focus();if(typeof openTool==="function")openTool("plugins");toast.remove();});
  host.appendChild(toast);
  while(host.children.length>4)host.firstElementChild.remove();
  window.setTimeout(()=>toast.remove(),7000);
  return;
 }
 if(!("Notification" in window)||Notification.permission!=="granted")return;
 try{const n=new Notification(title,{body,tag});n.onclick=()=>{window.focus();n.close();};}catch(e){}
}
async function pollDevWebNotifications(){
 if(!window.devWebMessagesReady||!window.devWebMessagesReady()||!window.__devWebMessageMe)return;
 try{
  const [requests,conversations]=await Promise.all([window.devWebMessagesCall("devweb_list_friend_requests"),window.devWebMessagesCall("devweb_list_conversations")]);
  for(const req of requests.filter(x=>x.direction==="received")){
   if(devWebNotificationPrimed&&!devWebSeenRequests.has(req.request_id))showDevWebNotification("New friend request","@"+req.username+" wants to be your friend.","friend-"+req.request_id);
   devWebSeenRequests.add(req.request_id);
  }
  for(const conv of conversations){
   const rows=await window.devWebMessagesSelect(conv.conversation_id),latest=rows[rows.length-1];if(!latest)continue;
   if(devWebNotificationPrimed&&!devWebSeenMessages.has(latest.id)&&latest.sender_id!==window.__devWebMessageMe){
    const sender=(conv.members||[]).find(m=>m.user_id===latest.sender_id);
    showDevWebNotification(conv.kind==="group"?(conv.title||"New group message"):(sender?"@"+sender.username:"New message"),latest.body,"message-"+latest.id);
   }
   devWebSeenMessages.add(latest.id);
  }
  devWebNotificationPrimed=true;
 }catch(e){}
}
function startDevWebNotificationPolling(){
 ensureDevWebNotificationControl();if(devWebNotificationTimer)clearInterval(devWebNotificationTimer);
 devWebNotificationPrimed=false;devWebSeenMessages.clear();devWebSeenRequests.clear();
 pollDevWebNotifications();devWebNotificationTimer=setInterval(pollDevWebNotifications,8000);
}

// Universal responsive device detection and user-adjustable safe zones.
function getSafeZoneDeviceInfo(){
  const width=window.innerWidth||document.documentElement.clientWidth||0;
  const height=window.innerHeight||document.documentElement.clientHeight||0;
  const touch=("ontouchstart" in window)||navigator.maxTouchPoints>0;
  const kind=width<=650?"Phone":width<=1024&&touch?"Tablet":width<=1024?"Compact screen":"Desktop";
  const dpr=window.devicePixelRatio||1;
  return {kind,width,height,dpr};
}
function renderSafeZoneDeviceInfo(){
  const info=getSafeZoneDeviceInfo();
  const text=info.kind+" · "+info.width+" × "+info.height+" CSS px";
  ["safeZoneDeviceInfo","safeZoneSettingsDevice"].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=text;});
}
function applySafeZone(){
  const z=appSettings.safeZone||{top:0,bottom:0,sides:0};
  const root=document.documentElement;
  root.style.setProperty("--dev-safe-top",Math.max(0,Math.min(48,Number(z.top)||0))+"px");
  root.style.setProperty("--dev-safe-bottom",Math.max(0,Math.min(64,Number(z.bottom)||0))+"px");
  root.style.setProperty("--dev-safe-sides",Math.max(0,Math.min(32,Number(z.sides)||0))+"px");
  renderSafeZoneDeviceInfo();
}
function updateSafeZonePreview(){
  const keys=["top","bottom","sides"];
  keys.forEach(key=>{
    const input=document.getElementById("safeZone"+key[0].toUpperCase()+key.slice(1));
    const output=document.getElementById("safeZone"+key[0].toUpperCase()+key.slice(1)+"Value");
    if(input&&output)output.textContent=input.value+" px";
  });
}
function openSafeZoneSetup(){
  const modal=document.getElementById("safeZoneModal");if(!modal)return;
  const z=appSettings.safeZone||{top:0,bottom:0,sides:0};
  ["top","bottom","sides"].forEach(key=>{const input=document.getElementById("safeZone"+key[0].toUpperCase()+key.slice(1));if(input)input.value=String(z[key]||0);});
  updateSafeZonePreview();renderSafeZoneDeviceInfo();modal.hidden=false;
}
function saveSafeZoneSetup(){
  const read=key=>Number(document.getElementById("safeZone"+key[0].toUpperCase()+key.slice(1))?.value||0);
  appSettings.safeZone={top:read("top"),bottom:read("bottom"),sides:read("sides")};
  appSettings.safeZoneComplete=true;saveSettings();applySafeZone();
  const modal=document.getElementById("safeZoneModal");if(modal)modal.hidden=true;
}
function useRecommendedSafeZone(){
  appSettings.safeZone={top:0,bottom:0,sides:0};
  ["top","bottom","sides"].forEach(key=>{const input=document.getElementById("safeZone"+key[0].toUpperCase()+key.slice(1));if(input)input.value="0";});
  saveSafeZoneSetup();
}
function initializeUniversalLayout(){
  applySafeZone();
  ["top","bottom","sides"].forEach(key=>{const input=document.getElementById("safeZone"+key[0].toUpperCase()+key.slice(1));if(input)input.addEventListener("input",updateSafeZonePreview);});
  window.addEventListener("resize",renderSafeZoneDeviceInfo,{passive:true});
  if(!appSettings.safeZoneComplete)openSafeZoneSetup();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initializeUniversalLayout,{once:true});
else initializeUniversalLayout();
