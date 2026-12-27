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

// The web build intentionally does not persist projects.\nlet savedProjects = [];
