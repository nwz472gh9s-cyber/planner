import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential, updatePassword, multiFactor, TotpMultiFactorGenerator, TotpSecret, getMultiFactorResolver } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, onSnapshot, getDocs, query, where, Timestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { getMessaging, getToken, deleteToken, isSupported } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging.js";

/* =====================================================================
   Planner — app logic
   Data (Firestore, all under users/{uid}/):
     events/{id}   event or recurring series
     tasks/{id}    day to-dos (unfinished ones carry over to today)
     notes/{date}  free-text notes for a day
     meta/categories  the calendars list {list:[{id,name,color,show}]}
   ===================================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyCM0jc1LPQw-kCLleoWx9WMhpQoQfc461A",
  authDomain: "planner-ppelek.firebaseapp.com",
  projectId: "planner-ppelek",
  storageBucket: "planner-ppelek.firebasestorage.app",
  messagingSenderId: "708575693106",
  appId: "1:708575693106:web:6ba8fc7245a6dfe378ef2b"
};
const VAPID = "BKaztnS15MCqrS_OZ3B_jhul4TO4Jh2Kgvx-xqk7P2S_PVEQuJu4WiB3X1vtI2_yWnCaTVhosZbjzwjZ4ivXA4Y"; // public Web Push key
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
let fs;
try { fs = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { fs = initializeFirestore(fb, {}); }
let swReg = null;
const swReady = ("serviceWorker" in navigator) ? navigator.serviceWorker.register("./sw.js").then(r => (swReg = r, navigator.serviceWorker.ready)).catch(() => null) : Promise.resolve(null);

/* ---------- Constants ---------- */
const MONTHS=["Ιανουάριος","Φεβρουάριος","Μάρτιος","Απρίλιος","Μάιος","Ιούνιος","Ιούλιος","Αύγουστος","Σεπτέμβριος","Οκτώβριος","Νοέμβριος","Δεκέμβριος"];
const MONTHS_GEN=["Ιανουαρίου","Φεβρουαρίου","Μαρτίου","Απριλίου","Μαΐου","Ιουνίου","Ιουλίου","Αυγούστου","Σεπτεμβρίου","Οκτωβρίου","Νοεμβρίου","Δεκεμβρίου"];
const MONTHS_SH=["Ιαν","Φεβ","Μαρ","Απρ","Μαΐ","Ιουν","Ιουλ","Αυγ","Σεπ","Οκτ","Νοε","Δεκ"];
const DOW=["Δε","Τρ","Τε","Πε","Πα","Σα","Κυ"];
const DOW_LONG=["Κυριακή","Δευτέρα","Τρίτη","Τετάρτη","Πέμπτη","Παρασκευή","Σάββατο"];
if(window.PLANNER_LANG==="en"){const sw=(A,B)=>A.splice(0,A.length,...B);
  sw(MONTHS,["January","February","March","April","May","June","July","August","September","October","November","December"]);sw(MONTHS_GEN,MONTHS.slice());
  sw(MONTHS_SH,["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]);sw(DOW,["Mo","Tu","We","Th","Fr","Sa","Su"]);
  sw(DOW_LONG,["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"])}
const ORD=["1η","2η","3η","4η"];
// 14 colour families x 5 tones (light → dark) = 70 ready-made colours
const HUES=[["Κόκκινο",0,72],["Πορτοκαλί",24,85],["Κεχριμπάρι",40,90],["Κίτρινο",52,88],["Λαχανί",85,62],["Πράσινο",135,48],["Τιρκουάζ",170,62],["Κυανό",192,72],["Μπλε",214,68],["Λουλακί",238,55],["Μωβ",270,55],["Ροζ",322,65],["Καφέ",25,38],["Γκρι",210,8]];
const TONES=[82,68,54,40,28];
const hsl2hex=(h,s,l)=>{s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))))).toString(16).padStart(2,"0");return `#${f(0)}${f(8)}${f(4)}`};
const PALETTE=HUES.flatMap(([n,h,s])=>TONES.map(l=>hsl2hex(h,s,l)));
const colorName=i=>`${HUES[Math.floor(i/5)][0]} ${["πολύ ανοιχτό","ανοιχτό","μεσαίο","σκούρο","πολύ σκούρο"][i%5]}`;
const LEGACY=["#1f5f7a","#7a4b1f","#6b3fa0","#b42318","#2f7a43"];
const DEFAULT_CATS=[
  {id:"c-efim",name:"Εφημερίες",color:"#3b3f45",show:true},
  {id:"c-iatr",name:"Ιατρείο",color:"#1f5f7a",show:true},
  {id:"c-heg",name:"ΗΕΓ",color:"#7c3aed",show:true},
  {id:"c-math",name:"Μαθήματα ειδικευομένων",color:"#2b7bba",show:true},
  {id:"c-syn",name:"Συνέδρια / Διαλέξεις",color:"#d97706",show:true},
  {id:"c-meet",name:"Συναντήσεις",color:"#0d9488",show:true},
  {id:"c-adeia",name:"Άδειες",color:"#2f7a43",show:true},
  {id:"c-pers",name:"Προσωπικά",color:"#d6249f",show:true},
  {id:"c-bday",name:"Γενέθλια / Επέτειοι",color:"#e11d48",show:true},
  {id:"c-done",name:"Ολοκληρωμένα",color:"#6cc07a",show:true},
  {id:"c-other",name:"Άλλο",color:"#8a8f98",show:true}
];
/* Calendar icons (simple line icons, 24x24 grid) */
const ICONS={
  moon:["Φεγγάρι (εφημερία)",'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'],
  steth:["Στηθοσκόπιο",'<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/>'],
  wave:["Κύμα (ΗΕΓ)",'<path d="M2 12h3l2-6 3 12 3-9 2 5 2-2h5"/>'],
  cap:["Καπέλο (μαθήματα)",'<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>'],
  mic:["Μικρόφωνο (διάλεξη)",'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'],
  people:["Άνθρωποι (συνάντηση)",'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'],
  plane:["Αεροπλάνο (άδεια)",'<path d="M10.5 13.5 3 11l1.5-1.5 7 .5 4.5-4.5a2 2 0 0 1 3 3L14.5 13l.5 7L13.5 21.5 11 14z"/>'],
  heart:["Καρδιά (προσωπικά)",'<path d="M12 20s-7.5-4.5-7.5-10A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 19.5 10C19.5 15.5 12 20 12 20z"/>'],
  gift:["Δώρο (γενέθλια)",'<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8C10 4 6.5 5 8 8M12 8c2-4 5.5-3 4 0"/>'],
  check:["Τικ (ολοκληρωμένα)",'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'],
  dot:["Κουκκίδα",'<circle cx="12" cy="12" r="4"/>'],
  book:["Βιβλίο",'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'],
  brain:["Εγκέφαλος",'<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3 3 3 0 0 0 3-3V7a3 3 0 0 0-3-3z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3 3 3 0 0 1-3-3"/>'],
  baby:["Παιδί",'<circle cx="12" cy="7" r="3.5"/><path d="M6 21v-3a6 6 0 0 1 12 0v3"/>'],
  home:["Σπίτι",'<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>'],
  cart:["Ψώνια",'<path d="M3 4h2l2.5 11h11L21 8H6.5"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'],
  paw:["Πατουσάκι",'<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5c0 2-2 2.5-4 2.5S8 19 8 17z"/>'],
  run:["Γυμναστική",'<circle cx="14" cy="4.5" r="2"/><path d="m7 21 3-6 3 2v4M6 12l3-4 4 1 3 3h3M10 15l3-6"/>'],
  phone:["Τηλέφωνο",'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'],
  star:["Αστέρι",'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'],
  pin:["Πινέζα",'<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'],
  doc:["Έγγραφο",'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'],
  cal:["Ημερολόγιο",'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
  syringe:["Σύριγγα",'<path d="m18 2 4 4M17 7l-9.5 9.5-3-3L14 4M14 4l6 6M9 11l2 2M4.5 16.5 2 22l5.5-2.5"/>'],
  pill:["Χάπι",'<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="m9.5 9.5 5 5"/>'],
  hospital:["Νοσοκομείο",'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7v6M9 10h6M9 21v-4h6v4"/>'],
  cross:["Σταυρός (ιατρικό)",'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'],
  thermo:["Θερμόμετρο",'<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/><path d="M12 15V9"/>'],
  ecg:["Καρδιογράφημα",'<path d="M2 12h4l2-5 4 10 2-5h8"/>'],
  micro:["Μικροσκόπιο",'<path d="M6 18h8M3 22h18M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2zM12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>'],
  dna:["DNA / γενετική",'<path d="M5 3c0 6 14 6 14 12M19 3c0 3-2 4.5-5 6M5 21c0-3 2-4.5 5-6M19 21c0-6-14-6-14-12"/><path d="M7 6h10M7 18h10"/>'],
  eye:["Μάτι",'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
  ear:["Αυτί / ακοή",'<path d="M6 8.5a6 6 0 0 1 12 0c0 6-6 6-6 10a3 3 0 0 1-6 0"/><path d="M15 8.5a3 3 0 0 0-6 0"/>'],
  neuron:["Νευρώνας",'<circle cx="12" cy="12" r="3"/><path d="M12 9V3M14.6 13.5 20 17M9.4 13.5 4 17M12 3l-2-1M12 3l2-1M20 17l1 2M4 17l-1 2"/>'],
  bed:["Κρεβάτι / νοσηλεία",'<path d="M2 20V6M2 16h20v4M22 16v-4a3 3 0 0 0-3-3h-8v7"/><circle cx="6.5" cy="11.5" r="2"/>'],
  ambul:["Ασθενοφόρο",'<path d="M3 17V8a1 1 0 0 1 1-1h10v10M14 10h4l3 4v3h-2"/><path d="M7 10v4M5 12h4"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'],
  clip:["Πρόχειρο / ιστορικό",'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>'],
  vial:["Δείγμα / εξέταση αίματος",'<path d="M9 2h6M10 2v14a2 2 0 0 0 4 0V2M10 10h4"/>'],
  wheel:["Αναπηρικό αμαξίδιο",'<circle cx="11" cy="4" r="1.5"/><path d="M11 7v6h5l2 5M11 10h5"/><path d="M8 11a5 5 0 1 0 7 6"/>'],
  brief:["Χαρτοφύλακας",'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>'],
  present:["Παρουσίαση",'<path d="M2 3h20M4 3v11h16V3M12 14v4M8 21l4-3 4 3"/>'],
  pen:["Στυλό / γράψιμο",'<path d="M16 3l5 5L8 21H3v-5z"/><path d="m14 5 5 5"/>'],
  laptop:["Υπολογιστής",'<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>'],
  mail:["Email",'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'],
  video:["Βιντεοκλήση",'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>'],
  chat:["Συζήτηση",'<path d="M21 12a8 8 0 0 1-11.6 7.2L3 21l1.8-5.9A8 8 0 1 1 21 12z"/>'],
  grad:["Αποφοίτηση / εξετάσεις",'<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>'],
  flask:["Έρευνα",'<path d="M9 3h6M10 3v6L4 20a1 1 0 0 0 .9 1.5h14.2A1 1 0 0 0 20 20l-6-11V3"/><path d="M7 15h10"/>'],
  chart:["Γράφημα / στατιστικά",'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'],
  folder:["Φάκελος",'<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
  print:["Εκτυπωτής",'<path d="M6 9V3h12v6M6 17H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7"/>'],
  sign:["Υπογραφή",'<path d="M3 17c3 0 4-8 6-8s0 8 3 8 3-4 5-4 2 3 4 3M3 21h18"/>'],
  award:["Βραβείο / διάκριση",'<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 8 5-3 5 3-1.5-8"/>'],
  mega:["Ανακοίνωση",'<path d="M3 10v4l13 5V5z"/><path d="M16 9a3 3 0 0 1 0 6M6 14l1 6h3l-1-5"/>'],
  clock:["Ρολόι",'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  alarm:["Ξυπνητήρι",'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 6M19 3l3 3"/>'],
  bell:["Καμπανάκι",'<path d="M18 16V11a6 6 0 0 0-12 0v5l-2 2h16z"/><path d="M10 21a2 2 0 0 0 4 0"/>'],
  hourgl:["Κλεψύδρα",'<path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10"/>'],
  flag:["Σημαία / ορόσημο",'<path d="M5 22V3M5 4h12l-2 4 2 4H5"/>'],
  target:["Στόχος",'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'],
  list:["Λίστα",'<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'],
  warn:["Προσοχή",'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'],
  lock:["Κλειδαριά / κωδικός",'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'],
  key:["Κλειδί",'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>'],
  repeat:["Επανάληψη / ρουτίνα",'<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'],
  cloud:["Cloud / backup",'<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z"/>'],
  money:["Χρήματα",'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>'],
  card:["Κάρτα / πληρωμή",'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>'],
  bank:["Τράπεζα",'<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>'],
  receipt:["Λογαριασμός",'<path d="M5 2v20l3-2 2 2 2-2 2 2 2-2 3 2V2z"/><path d="M9 7h6M9 11h6M9 15h4"/>'],
  euro:["Ευρώ",'<path d="M18 6a7 7 0 1 0 0 12M4 10h10M4 14h9"/>'],
  car:["Αυτοκίνητο",'<path d="M5 17H3v-5l2-5h14l2 5v5h-2"/><path d="M3 12h18"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>'],
  wrench:["Επισκευή / συντήρηση",'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>'],
  shield:["Ασφάλεια",'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'],
  cup:["Καφές",'<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3"/>'],
  food:["Φαγητό",'<path d="M4 3v8a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3M6 13v8M6 3v5M18 3c-2 0-3 3-3 7h3v11"/>'],
  basket:["Αγορές / σούπερ μάρκετ",'<path d="M3 9h18l-2 11H5z"/><path d="m8 9 4-6 4 6M9 13v4M15 13v4"/>'],
  plant:["Φυτό / κήπος",'<path d="M7 20h10M12 20v-8M12 12c0-4 3-7 7-7 0 4-3 7-7 7zM12 14c0-3-2-5-6-5 0 3 2 5 6 5z"/>'],
  broom:["Καθαριότητα",'<path d="m14 4 6 6M17 7l-8 8M9 15l-5 2 2 5 5-2 2-5z"/>'],
  shirt:["Ρούχα",'<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 2-2 3-4 3S9 5 8 3z"/>'],
  scissor:["Κομμωτήριο",'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>'],
  cat:["Γάτα",'<path d="M4 20V9l3-5 3 4h4l3-4 3 5v11z"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M11 16.5h2"/>'],
  dog:["Σκύλος",'<path d="M10 5.2C10 3.9 8.8 3 7.5 3 6 3 5 4 4.6 5.6L3 12l3 1M14 5.2C14 3.9 15.2 3 16.5 3c1.5 0 2.5 1 2.9 2.6L21 12l-3 1"/><path d="M6 11v4a6 6 0 0 0 12 0v-4a6 6 0 0 0-12 0z"/><circle cx="10" cy="12" r=".8"/><circle cx="14" cy="12" r=".8"/><path d="M11 16h2l-1 1z"/>'],
  family:["Οικογένεια",'<circle cx="8" cy="5" r="2.5"/><circle cx="16" cy="5" r="2.5"/><circle cx="12" cy="12" r="2"/><path d="M4 21v-7a4 4 0 0 1 8 0M12 21v-5M20 21v-7a4 4 0 0 0-8 0"/>'],
  music:["Μουσική",'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'],
  film:["Σινεμά",'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M3 12h18"/>'],
  theater:["Θέατρο",'<path d="M3 4h10v6a5 5 0 0 1-10 0z"/><path d="M11 12h10v4a5 5 0 0 1-10 0M6 8h.01M10 8h.01M15 15h.01M19 15h.01"/>'],
  camera:["Φωτογραφία",'<path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>'],
  palette:["Ζωγραφική / τέχνη",'<path d="M12 21a9 9 0 1 1 9-9c0 3-3 3-5 3-1.5 0-2 1.5-1 2.5S14 21 12 21z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="16" cy="8.5" r="1"/>'],
  game:["Παιχνίδι",'<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15 12h.01M18 13h.01"/>'],
  yoga:["Γιόγκα / διαλογισμός",'<circle cx="12" cy="4.5" r="2"/><path d="M12 7v6M5 10l7 3 7-3M7 20l5-4 5 4M4 20h16"/>'],
  bike:["Ποδήλατο",'<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M15 6h2l1.5 11M5.5 17 9 9h6l-3.5 8M9 6h3"/>'],
  swim:["Κολύμβηση",'<circle cx="17" cy="6" r="2"/><path d="M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M5 13l5-4 4 3 3-2"/>'],
  apple:["Διατροφή",'<path d="M12 7c-2-2-7-2-7 4 0 5 3 10 7 9 4 1 7-4 7-9 0-6-5-6-7-4z"/><path d="M12 7c0-2 1-4 3-4"/>'],
  sleep:["Ύπνος",'<path d="M3 13a9 9 0 0 0 17 4A8 8 0 0 1 9 5a9 9 0 0 0-6 8z"/><path d="M15 3h4l-4 4h4"/>'],
  tooth:["Οδοντίατρος",'<path d="M7 3c-3 0-4 3-3 6l2 11c.3 1.5 2.4 1.5 2.7 0L10 14h4l1.3 6c.3 1.5 2.4 1.5 2.7 0l2-11c1-3 0-6-3-6-2 0-3 1-5 1S9 3 7 3z"/>'],
  glasses:["Γυαλιά / οφθαλμίατρος",'<circle cx="6" cy="15" r="4"/><circle cx="18" cy="15" r="4"/><path d="M10 15h4M2 15l2-8M22 15l-2-8"/>'],
  globe:["Ταξίδι εξωτερικού",'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'],
  suitcase:["Βαλίτσα",'<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v5M15 11v5"/>'],
  train:["Τρένο / ΚΤΕΛ",'<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r=".7"/><circle cx="15" cy="14" r=".7"/>'],
  ship:["Πλοίο",'<path d="M3 17l2 4h14l2-4-9-3z"/><path d="M6 15V9h12v6M12 4v5"/>'],
  beach:["Παραλία / διακοπές",'<path d="M3 21h18M12 21V11M5 11a7 7 0 0 1 14 0z"/>'],
  mount:["Βουνό / εκδρομή",'<path d="m2 20 7-12 4 6 3-4 6 10z"/>'],
  map:["Χάρτης",'<path d="M3 6 9 4l6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'],
  building:["Κτίριο / υπηρεσία",'<rect x="4" y="3" width="16" height="18"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3"/>'],
  church:["Εκκλησία",'<path d="M12 2v4M10 4h4M8 21V10l4-4 4 4v11M4 21v-6l4-2M20 21v-6l-4-2M2 21h20M11 21v-4h2v4"/>'],
  cake:["Τούρτα",'<path d="M4 21v-8h16v8M4 16c2 1.5 4 1.5 5 0 1.5 1.5 3.5 1.5 5 0 1.5 1.5 3.5 1.5 5 0M12 13V9M12 6a1 1 0 0 1 0-2"/><path d="M2 21h20"/>'],
  party:["Πάρτι",'<path d="M4 21 9 8l7 7z"/><path d="M14 4v2M19 9h2M17.5 4.5l-1.5 1.5M18 13h.01M12 9c1-1 1-3 0-4"/>'],
  tree:["Χριστούγεννα",'<path d="M12 2 6 10h3l-4 6h4l-3 4h12l-3-4h4l-4-6h3z"/><path d="M12 20v2"/>'],
  sun:["Ήλιος",'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
  bolt:["Επείγον / ενέργεια",'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'],
  sparkle:["Νέο / ιδέα",'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'],
  bulb:["Ιδέα",'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>']
};
const ICON_GROUPS=[["Βασικά", ["moon", "steth", "wave", "cap", "mic", "people", "plane", "heart", "gift", "check", "dot", "book", "brain", "baby", "home", "cart", "car", "wrench", "paw", "run", "phone", "star", "pin", "doc", "cal"]], ["Ιατρικά", ["syringe", "pill", "hospital", "cross", "thermo", "ecg", "micro", "dna", "eye", "ear", "neuron", "bed", "ambul", "clip", "vial", "wheel"]], ["Δουλειά & διδασκαλία", ["brief", "present", "pen", "laptop", "mail", "video", "chat", "grad", "flask", "chart", "folder", "print", "sign", "award", "mega"]], ["Χρόνος & οργάνωση", ["clock", "alarm", "bell", "hourgl", "flag", "target", "list", "warn", "lock", "key", "repeat", "cloud"]], ["Χρήματα & διοικητικά", ["money", "card", "bank", "receipt", "euro", "shield", "building"]], ["Σπίτι & ελεύθερος χρόνος", ["cup", "food", "basket", "plant", "broom", "shirt", "scissor", "cat", "dog", "family", "music", "film", "theater", "camera", "palette", "game"]], ["Υγεία & ευεξία", ["yoga", "bike", "swim", "apple", "sleep", "tooth", "glasses"]], ["Ταξίδια & μέρη", ["globe", "suitcase", "train", "ship", "beach", "mount", "map", "church"]], ["Γιορτές & άλλα", ["cake", "party", "tree", "sun", "bolt", "sparkle", "bulb"]]];
const iconGrid=(cur,attr)=>`<div class="icgroups">${`<input type="search" class="icsearch" data-icsearch placeholder="Αναζήτηση εικονιδίου, π.χ. αυτοκίνητο" aria-label="Αναζήτηση εικονιδίου" autocomplete="off">`+ICON_GROUPS.map(([g,ks])=>`<div class="icg"><h5>${g}</h5><div class="icgrid">${ks.filter(k=>ICONS[k]).map(k=>`<button type="button" class="icb${k===cur?" on":""}" ${attr}="${k}" title="${esc(ICONS[k][0])}" aria-label="${esc(ICONS[k][0])}" data-kw="${esc(icKw(k))}">${svgI(k,20)}</button>`).join("")}</div></div>`).join("")}</div>`;
const DEF_ICON={"c-efim":"moon","c-iatr":"steth","c-heg":"wave","c-math":"cap","c-syn":"mic","c-meet":"people","c-adeia":"plane","c-pers":"heart","c-bday":"gift","c-done":"check","c-other":"dot"};
const svgI=(k,sz=14)=>ICONS[k]?`<svg class="ic" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k][1]}</svg>`:"";
const catIcon=c=>c?(c.icon||DEF_ICON[c.id]||""):"";
const REPEATS=["none","daily","weekdays","weekly","biweekly","monthly","monthly-nth","yearly","custom"];
const ALERTS=[[-1,"Καμία"],[0,"Τη στιγμή του event"],[5,"5 λεπτά πριν"],[10,"10 λεπτά πριν"],[15,"15 λεπτά πριν"],[30,"30 λεπτά πριν"],[60,"1 ώρα πριν"],[120,"2 ώρες πριν"],[1440,"1 μέρα πριν"],[2880,"2 μέρες πριν"],[10080,"1 εβδομάδα πριν"]];
const DAY_START=7, DAY_END=21, DUR=30;let PXM=0.8; // DUR: default event length in minutes // timeline: hours shown by default, pixels per minute

/* ---------- Date helpers ---------- */
const pad=n=>String(n).padStart(2,"0");
const key=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
const parse=k=>{const[a,b,c]=k.split("-").map(Number);return new Date(a,b-1,c)};
const kOf=dt=>key(dt.getFullYear(),dt.getMonth(),dt.getDate());
const addDays=(k,n)=>{const d=parse(k);d.setDate(d.getDate()+n);return kOf(d)};
const diffDays=(a,b)=>Math.round((parse(a)-parse(b))/864e5);
const daysIn=(y,m)=>new Date(y,m+1,0).getDate();
const toMin=t=>{if(!t)return null;const[h,m]=t.split(":").map(Number);return h*60+m};
const fromMin=m=>`${pad(Math.floor(m/60))}:${pad(m%60)}`;
const mondayOf=k=>{const d=parse(k);return addDays(k,-((d.getDay()+6)%7))};
const isoWeek=k=>{const d=parse(k);d.setDate(d.getDate()+3-((d.getDay()+6)%7));const w1=new Date(d.getFullYear(),0,4);return 1+Math.round(((d-w1)/864e5-3+((w1.getDay()+6)%7))/7)};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const fmtLong=k=>{const d=parse(k);return `${DOW_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`};
const fmtShort=k=>{const d=parse(k);return `${d.getDate()} ${MONTHS_SH[d.getMonth()]}`};
const toEU=k=>k?`${k.slice(8,10)}/${k.slice(5,7)}/${k.slice(0,4)}`:"";
function fromEU(t){
  const m=String(t||"").trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/);if(!m)return null;
  let[,d,mo,y]=m;y=y.length===2?"20"+y:y;const k=`${y}-${pad(+mo)}-${pad(+d)}`;const dt=parse(k);
  return dt.getDate()===+d&&dt.getMonth()===+mo-1?k:null;
}
const nowDate=()=>new Date();
const todayK=()=>kOf(nowDate());

/* ---------- Greek public holidays ---------- */
function orthodoxEaster(y){const a=y%4,b=y%7,c=y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7;
  const mo=Math.floor((d+e+114)/31),da=((d+e+114)%31)+1;const dt=new Date(y,mo-1,da);dt.setDate(dt.getDate()+13);return dt}
const holCache={};
function holidays(y){
  if(holCache[y])return holCache[y];
  const E=orthodoxEaster(y),off=n=>{const d=new Date(E);d.setDate(d.getDate()+n);return kOf(d)};
  const h={},add=(k,name,note="")=>{h[k]={name,note}};
  add(key(y,0,1),"Πρωτοχρονιά");
  add(key(y,0,6),"Θεοφάνεια");
  add(off(-48),"Καθαρά Δευτέρα");
  add(key(y,2,25),"Ευαγγελισμός / 25η Μαρτίου");
  add(off(-2),"Μεγάλη Παρασκευή");
  add(off(0),"Κυριακή του Πάσχα");
  add(off(1),"Δευτέρα του Πάσχα");
  const may1=key(y,4,1),diff=(parse(may1)-E)/864e5;
  add(may1,"Πρωτομαγιά",diff>=-6&&diff<=1?"Συμπίπτει με τη Μεγάλη Εβδομάδα/Πάσχα· συνήθως μετατίθεται με υπουργική απόφαση.":"");
  add(off(50),"Αγίου Πνεύματος","Αργία για το Δημόσιο· στον ιδιωτικό τομέα κατά συλλογική σύμβαση.");
  add(key(y,7,15),"Κοίμηση της Θεοτόκου");
  add(key(y,9,28),"Επέτειος του «Όχι»");
  add(key(y,11,25),"Χριστούγεννα");
  add(key(y,11,26),"Σύναξη της Θεοτόκου");
  return holCache[y]=h;
}
const holOf=k=>holidays(+k.slice(0,4))[k];
const isWeekendK=k=>{const g=parse(k).getDay();return g===0||g===6};
const greenK=k=>isWeekendK(k)||!!holOf(k);

/* ---------- Recurrence ---------- */
function nthInfo(k){const d=parse(k),n=Math.ceil(d.getDate()/7);return{wd:d.getDay(),n:n>=5?-1:n}}
function nthDate(y,m,wd,n){
  if(n===-1){const last=new Date(y,m,daysIn(y,m));last.setDate(last.getDate()-((last.getDay()-wd+7)%7));return last}
  const first=new Date(y,m,1);first.setDate(1+((wd-first.getDay()+7)%7)+(n-1)*7);return first.getMonth()===m?first:null;
}
function repeatLabel(rep,k){
  const d=parse(k);
  return {none:"Καμία",daily:"Κάθε μέρα",weekdays:"Καθημερινές (Δε–Πα)",
    weekly:`Κάθε ${DOW_LONG[d.getDay()]}`,biweekly:`Ανά 2 εβδομάδες (${DOW_LONG[d.getDay()]})`,
    monthly:`Κάθε μήνα στις ${d.getDate()}`,
    "monthly-nth":(()=>{const{wd,n}=nthInfo(k);return `Κάθε μήνα, ${n===-1?"τελευταία":ORD[n-1]} ${DOW_LONG[wd]}`})(),
    yearly:`Κάθε χρόνο στις ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`,custom:"Προσαρμοσμένη…"}[rep]||"";
}
const RUNITS=[["d","μέρες"],["w","εβδομάδες"],["m","μήνες"],["y","χρόνια"]];
function customLabel(ev){const n=+ev.rint||1,u=ev.runit||"w";const un={d:n===1?"μέρα":`${n} μέρες`,w:n===1?"εβδομάδα":`${n} εβδομάδες`,m:n===1?"μήνα":`${n} μήνες`,y:n===1?"χρόνο":`${n} χρόνια`}[u];
  const days=u==="w"&&ev.rdays&&ev.rdays.length?" · "+[1,2,3,4,5,6,0].filter(x=>ev.rdays.includes(x)).map(x=>DOW[(x+6)%7]).join(", "):"";return `Κάθε ${un}${days}`}
const monOf=d=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));x.setHours(0,0,0,0);return x};
function occurrences(ev,from,to){
  const rep=ev.repeat||"none";
  if(rep==="none")return ev.date>=from&&ev.date<=to?[ev.date]:[];
  const end=ev.until&&ev.until<to?ev.until:to;
  if(end<ev.date||end<from)return [];
  const ex=new Set(ev.exdates||[]),out=[],S=parse(ev.date),T=parse(end);
  const startK=ev.date>from?ev.date:from,F=parse(startK);
  const push=d=>{if(!d)return;const k=kOf(d);if(k>=startK&&k<=end&&!ex.has(k))out.push(k)};
  if(rep==="daily"||rep==="weekdays"){
    for(const d=new Date(F);d<=T;d.setDate(d.getDate()+1)){if(rep==="weekdays"&&(d.getDay()===0||d.getDay()===6))continue;push(new Date(d))}
  }else if(rep==="weekly"||rep==="biweekly"){
    const st=rep==="weekly"?7:14,n=Math.max(0,Math.floor(diffDays(startK,ev.date)/st));
    const d=new Date(S);d.setDate(d.getDate()+n*st);for(;d<=T;d.setDate(d.getDate()+st))push(new Date(d));
  }else if(rep==="monthly"||rep==="monthly-nth"){
    const day=S.getDate(),{wd,n}=nthInfo(ev.date);let y=F.getFullYear(),m=F.getMonth();
    while(new Date(y,m,1)<=T){
      if(rep==="monthly"){if(day<=daysIn(y,m))push(new Date(y,m,day))}else push(nthDate(y,m,wd,n));
      if(++m>11){m=0;y++}
    }
  }else if(rep==="yearly"){
    for(let y=F.getFullYear();y<=T.getFullYear();y++){if(S.getDate()<=daysIn(y,S.getMonth()))push(new Date(y,S.getMonth(),S.getDate()))}
  }else if(rep==="custom"){
    const N=Math.max(1,+ev.rint||1),u=ev.runit||"w";
    if(u==="d"){const n=Math.max(0,Math.floor(diffDays(startK,ev.date)/N));const d=new Date(S);d.setDate(d.getDate()+n*N);for(;d<=T;d.setDate(d.getDate()+N))push(new Date(d))}
    else if(u==="w"){const days=ev.rdays&&ev.rdays.length?ev.rdays:[S.getDay()],m0=monOf(S);
      for(const d=new Date(F);d<=T;d.setDate(d.getDate()+1)){if(!days.includes(d.getDay()))continue;const wk=Math.round((monOf(d)-m0)/604800000);if(wk>=0&&wk%N===0)push(new Date(d))}}
    else if(u==="m"){const day=S.getDate();let y=S.getFullYear(),m=S.getMonth();while(new Date(y,m,1)<=T){if(day<=daysIn(y,m))push(new Date(y,m,day));m+=N;while(m>11){m-=12;y++}}}
    else if(u==="y"){for(let y=S.getFullYear();y<=T.getFullYear();y+=N){if(S.getDate()<=daysIn(y,S.getMonth()))push(new Date(y,S.getMonth(),S.getDate()))}}
  }
  return out;
}
const spanOf=ev=>ev.endDate&&ev.endDate>ev.date?diffDays(ev.endDate,ev.date):0;
const isSeries=ev=>ev&&ev.repeat&&ev.repeat!=="none";
const isTimed=ev=>!!ev.start&&!spanOf(ev);

/* ---------- State ---------- */
let view="month", cur=todayK();
try{const s=JSON.parse(localStorage.getItem("planner-ui")||"{}");if(s.view)view=s.view}catch(e){}
if(cur<"2000-01-01")cur=todayK();
const isPhone=()=>matchMedia("(max-width:640px)").matches;
let mmode=null,selDay=null;try{mmode=localStorage.getItem("planner-mmode")}catch(e){}
const MMODES=[["compact","Συνοπτική",'<rect x="3" y="10" width="18" height="4" rx="2"/>'],["stacked","Σε στοίβα",'<rect x="4" y="5" width="16" height="5" rx="2.5"/><rect x="4" y="14" width="16" height="5" rx="2.5"/>'],["details","Στοιχεία",'<rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/><path d="M7 7.5h8M7 16.5h6"/>'],["list","Λίστα",'<rect x="4" y="3" width="16" height="9" rx="1.5"/><path d="M4 16h16M4 20h16"/>']];
MMODES.splice(0,MMODES.length,...MMODES.filter(x=>["details","list"].includes(x[0])));
const MM_OK=["details","list"];
const curMode=()=>MM_OK.includes(mmode)?mmode:(isPhone()?"list":"details");
const saveUI=()=>{try{localStorage.setItem("planner-ui",JSON.stringify({view,cur}))}catch(e){}};
let events={}, tasks={}, notes={}, cats=DEFAULT_CATS, uid=null, unsubs=[], agendaDays=60;
const $=id=>document.getElementById(id);
const catOf=ev=>cats.find(c=>c.id===ev.cat);
const iconOf=ev=>svgI(ev.icon||catIcon(catOf(ev)),12);
const isDone=ev=>!!(ev&&(ev.done||(ev.doneOcc&&ev.occ&&ev.doneOcc.includes(ev.occ))));
const TIME_RE=/^\s*\d{1,2}[:.]\d{2}(\s*[-–]\s*\d{1,2}[:.]\d{2})?\s*/;
const dT=e=>{const t=e.title||"";if(!e.start||!TIME_RE.test(t))return t;const r=t.replace(TIME_RE,"");return r||t};
const isImp=ev=>!!(ev&&(ev.imp||(ev.impOcc&&ev.occ&&ev.impOcc.includes(ev.occ))));
const IMP_C="#e0453a",SPECIAL=new Set(["c-done","c-imp"]);
const impC=()=>(cats.find(c=>c.id==="c-imp")||{}).color||IMP_C;
const applyImpVars=()=>{const r=document.documentElement.style,c=impC();r.setProperty("--imp",c);r.setProperty("--imp-ink",`color-mix(in srgb,${c} 78%,#000)`);r.setProperty("--imp-bg",`color-mix(in srgb,${c} 12%,#fff)`)};
const mk=e=>e.isTask?"":isDone(e)?"✓ ":isImp(e)?'<span class="impm" aria-label="Σημαντικό">!</span>':"";
let impOnly=false;try{impOnly=localStorage.getItem("planner-imponly")==="1"}catch(e){}
const UC=()=>cats.filter(c=>!SPECIAL.has(c.id)); // calendars shown in lists (the old «Ολοκληρωμένα» is internal now)
const doneOn=()=>{try{return localStorage.getItem("planner-donetasks")!=="0"}catch(e){return true}};
const NOCAT="#c08a00"; // items without a calendar: amber, distinct from the dark calendars
const colorOf=ev=>isDone(ev)?((cats.find(c=>c.id==="c-done")||{}).color||"#6cc07a"):isImp(ev)?impC():ev.hex||(catOf(ev)||{}).color||(typeof ev.color==="number"?LEGACY[ev.color]:null)||NOCAT;
const GRP_DEF={"c-efim":"h","c-iatr":"h","c-heg":"h","c-math":"h","c-syn":"h","c-meet":"h"};
const grpOf=c=>c?(c.grp||GRP_DEF[c.id]||"p"):"p";
const SETS=[["all","Όλα"],["h","Νοσοκομείο"],["p","Προσωπικά"]];
let curSet="all";try{curSet=localStorage.getItem("planner-set")||"all"}catch(e){}
const visible=ev=>{if(impOnly&&ev&&(ev.id||ev.title)&&!isImp(ev)&&!(ev.impOcc&&ev.impOcc.length))return false;const c=catOf(ev);if(c&&c.show===false&&!SPECIAL.has(c.id))return false;if(!c||SPECIAL.has(c.id))return true;return curSet==="all"||grpOf(c)===curSet||grpOf(c)==="b"};

/* ---------- Auth ---------- */
const AUTH_MSG={
  "auth/invalid-credential":"Λάθος email ή κωδικός.",
  "auth/wrong-password":"Λάθος κωδικός.",
  "auth/user-not-found":"Δεν υπάρχει λογαριασμός με αυτό το email.",
  "auth/invalid-email":"Το email δεν είναι έγκυρο.",
  "auth/weak-password":"Ο νέος κωδικός είναι πολύ αδύναμος. Βάλε τουλάχιστον 6 χαρακτήρες.",
  "auth/too-many-requests":"Πολλές αποτυχημένες προσπάθειες. Δοκίμασε ξανά σε λίγα λεπτά.",
  "auth/network-request-failed":"Δεν υπάρχει σύνδεση στο ίντερνετ. Αυτό χρειάζεται ίντερνετ.",
  "auth/invalid-verification-code":"Ο 6ψήφιος κωδικός δεν είναι σωστός ή έληξε. Γράψε τον τωρινό.","auth/requires-recent-login":"Για ασφάλεια, γράψε ξανά τον κωδικό σου.","auth/unsupported-first-factor":"Αυτός ο τρόπος σύνδεσης δεν υποστηρίζει 2FA.","auth/unauthorized-domain":"Η διεύθυνση αυτή δεν έχει εγκριθεί στο Firebase (Authentication → Settings → Authorized domains)."
};
const showMsg=(el,t,kind)=>{el.innerHTML=t?`<div class="msg${kind?" "+kind:""}">${esc(t)}</div>`:""};
let loginResolver=null;
const totpHint=r=>r.hints.find(h=>h.factorId===TotpMultiFactorGenerator.FACTOR_ID)||r.hints[0];
$("loginForm").onsubmit=async e=>{
  e.preventDefault();$("lBtn").disabled=true;showMsg($("lMsg"),"");
  try{
    if(loginResolver){const code=$("lCode").value.replace(/\D/g,"");await loginResolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(totpHint(loginResolver).uid,code));loginResolver=null;$("lCodeWrap").hidden=true;$("lCode").value=""}
    else await signInWithEmailAndPassword(auth,$("lEmail").value.trim(),$("lPass").value)}
  catch(err){
    if(err.code==="auth/multi-factor-auth-required"){loginResolver=getMultiFactorResolver(auth,err);$("lCodeWrap").hidden=false;showMsg($("lMsg"),"Γράψε τον 6ψήφιο κωδικό από την εφαρμογή του κινητού σου.","ok");setTimeout(()=>$("lCode").focus(),50)}
    else showMsg($("lMsg"),AUTH_MSG[err.code]||"Η σύνδεση απέτυχε ("+err.code+").")}
  $("lBtn").disabled=false;
};
$("lReset").onclick=async()=>{
  const em=$("lEmail").value.trim();
  if(!em){showMsg($("lMsg"),"Γράψε πρώτα το email σου και πάτα ξανά.");return}
  try{await sendPasswordResetEmail(auth,em);showMsg($("lMsg"),"Σου στείλαμε email για νέο κωδικό. Κοίτα και στα ανεπιθύμητα.","ok")}
  catch(err){showMsg($("lMsg"),AUTH_MSG[err.code]||"Δεν στάλθηκε ("+err.code+").")}
};

onAuthStateChanged(auth,user=>{
  $("boot").hidden=true;
  unsubs.forEach(u=>u());unsubs=[];
  if(!user){uid=null;events={};tasks={};notes={};cats=DEFAULT_CATS;$("app").hidden=true;$("login").hidden=false;return}
  uid=user.uid;$("who").textContent=user.email;
  $("login").hidden=true;$("app").hidden=false;
  render();
  const sub=(name,fn)=>unsubs.push(onSnapshot(collection(fs,"users",uid,name),{includeMetadataChanges:true},snap=>{
    const next={};snap.forEach(d=>{next[d.id]=d.data()});fn(next);setSync(snap.metadata.hasPendingWrites);scheduleRender();
  },err=>toast("Πρόβλημα με τα δεδομένα: "+err.code)));
  sub("events",v=>{events={};for(const[k,x]of Object.entries(v))if(x&&x.date)events[k]=x;scheduleAlerts();queueAlertSync()});
  sub("tasks",v=>{tasks=v;scheduleAlerts();queueAlertSync()});
  sub("notes",v=>{notes=v});
  unsubs.push(onSnapshot(doc(fs,"users",uid,"meta","categories"),snap=>{
    const v=snap.exists()?snap.data():null;
    cats=v&&Array.isArray(v.list)&&v.list.length?v.list.map(c=>({show:true,...c})):DEFAULT_CATS;
    applyImpVars();scheduleRender();
  },()=>{}));
});

/* ---------- Sync indicator ---------- */
let pending=false;
function setSync(p){pending=p;paintSync()}
function paintSync(){
  const off=!navigator.onLine;
  $("sync").classList.toggle("off",off||pending);
  $("sync").title=off?(pending?"Αποστολή όταν συνδεθείς":"Χωρίς ίντερνετ"):pending?"Αποστολή αλλαγών…":"Συγχρονισμένο";
  $("syncTxt").textContent=off?(pending?"Χωρίς ίντερνετ · οι αλλαγές θα σταλούν αργότερα":"Χωρίς ίντερνετ · προβολή αποθηκευμένων"):pending?"Αποστολή αλλαγών…":"Συγχρονισμένο";
}
addEventListener("online",paintSync);addEventListener("offline",paintSync);

/* ---------- Store ---------- */
const dref=(col,id)=>doc(fs,"users",uid,col,id);
function put(col,id,data,store){store[id]=data;scheduleRender();setDoc(dref(col,id),data).catch(err=>toast("Δεν αποθηκεύτηκε: "+err.code))}
function del(col,id,store){delete store[id];scheduleRender();deleteDoc(dref(col,id)).catch(err=>toast("Δεν διαγράφηκε: "+err.code))}
const saveEvent=(id,d)=>put("events",id,d,events);
const removeEvent=id=>del("events",id,events);
const saveTask=(id,d)=>put("tasks",id,d,tasks);
const removeTask=id=>del("tasks",id,tasks);
function saveCats(list){cats=list;applyImpVars();scheduleRender();setDoc(doc(fs,"users",uid,"meta","categories"),{list}).catch(err=>toast("Δεν αποθηκεύτηκαν τα ημερολόγια: "+err.code))}

/* ---------- Toast with undo ---------- */
let toastT;
function toast(t,undo){
  $("toastTxt").textContent=t;$("toast").hidden=false;
  const b=$("toastBtn");b.hidden=!undo;b.onclick=()=>{undo();$("toast").hidden=true};
  clearTimeout(toastT);toastT=setTimeout(()=>$("toast").hidden=true,undo?6000:2600);
}

/* ---------- Queries ---------- */
// Every visible event occurrence touching [from,to], placed on each day it covers.
function byDate(from,to){
  const m={};
  for(const[id,ev]of Object.entries(events)){
    if(!visible(ev))continue;
    const sp=spanOf(ev);
    for(const s of occurrences(ev,sp?addDays(from,-sp):from,to)){
      if(impOnly&&!isImp({...ev,occ:s}))continue;
      for(let i=0;i<=sp;i++){const k=addDays(s,i);if(k<from||k>to)continue;(m[k]=m[k]||[]).push({id,occ:s,day:k,i,sp,...ev})}
    }
  }
  const dc=cats.find(c=>c.id==="c-done");
  if(!impOnly&&doneOn())for(const[id,t]of Object.entries(tasks)){if(!t.done||!t.doneDate||t.doneDate<from||t.doneDate>to||(t.cat&&!visible({cat:t.cat})))continue;(m[t.doneDate]=m[t.doneDate]||[]).push({id:"task:"+id,occ:t.doneDate,day:t.doneDate,i:0,sp:0,title:"✓ "+t.title,date:t.doneDate,cat:"c-done",isTask:true})}
  for(const a of Object.values(m))a.sort((x,y)=>(y.sp-x.sp)||((x.start||"")>(y.start||"")?1:-1)||(x.title>y.title?1:-1));
  return m;
}
// Day to-dos: unfinished ones appear on their own date, or today if that date has passed.
function tasksFor(k){
  const T=todayK();
  return Object.entries(tasks).map(([id,t])=>({id,...t})).filter(t=>t.done?t.doneDate===k:(t.date<T?k===T:t.date===k))
    .sort((a,b)=>(a.done-b.done)||((a.created||0)-(b.created||0)));
}
const timeTxt=e=>e.start&&!e.sp?`<b>${e.start}${e.end?"–"+e.end:""}</b> · `:"";

/* ---------- Weather (Patras, Open-Meteo, no key; only the city's coordinates are sent) ---------- */
const wkOn=()=>{try{return localStorage.getItem("planner-wkn")!=="0"}catch(e){return true}};
const holMode=()=>{try{return localStorage.getItem("planner-hol")||"name"}catch(e){return "name"}};
const holLabel=h=>{const m=holMode();return !h||m==="none"?"":m==="word"?"Αργία":h.name};
let wx={};const wxOn=()=>{try{return localStorage.getItem("planner-wx")!=="0"}catch(e){return true}};
function wxLoad(){
  if(!wxOn())return;
  try{const c=JSON.parse(localStorage.getItem("planner-wxc")||"null");if(c&&Date.now()-c.t<3*3600e3){wx=c.d;return}}catch(e){}
  fetch("https://api.open-meteo.com/v1/forecast?latitude=38.25&longitude=21.73&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FAthens&forecast_days=16")
    .then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.daily)return;const d={};j.daily.time.forEach((k,i)=>d[k]={c:j.daily.weather_code[i],hi:Math.round(j.daily.temperature_2m_max[i]),lo:Math.round(j.daily.temperature_2m_min[i])});
      wx=d;try{localStorage.setItem("planner-wxc",JSON.stringify({t:Date.now(),d}))}catch(e){}scheduleRender()}).catch(()=>{});
}
const WXI={sun:'<circle cx="12" cy="12" r="4.2" fill="#f2b705" stroke="#e09a00"/><path stroke="#e09a00" d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
 part:'<circle cx="9" cy="9" r="3.6" fill="#f2b705" stroke="#e09a00"/><path fill="#eef2f5" stroke="#8a97a3" d="M8 19h9.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A3 3 0 0 0 8 19z"/>',
 cloud:'<path fill="#e6ebef" stroke="#7d8a96" d="M7 18.5h10.5a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.4A3.4 3.4 0 0 0 7 18.5z"/>',
 rain:'<path fill="#e6ebef" stroke="#7d8a96" d="M7 15h10.5a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.4A3.4 3.4 0 0 0 7 15z"/><path stroke="#3a86d1" d="M9 17.5l-1 3M13 17.5l-1 3M17 17.5l-1 3"/>',
 snow:'<path fill="#e6ebef" stroke="#7d8a96" d="M7 15h10.5a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.4A3.4 3.4 0 0 0 7 15z"/><path stroke="#6aa9dc" d="M9 18v3M7.6 19.5h2.8M15 18v3M13.6 19.5h2.8"/>',
 storm:'<path fill="#dfe4e8" stroke="#6b7884" d="M7 14.5h10.5a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.4A3.4 3.4 0 0 0 7 14.5z"/><path fill="#f2b705" stroke="#e09a00" d="M12.5 15l-2.5 4h2.2l-1 3.5 3.6-5h-2.3l1.2-2.5z"/>'};
const wxKind=c=>c<=1?"sun":c===2?"part":c<=48?"cloud":c>=95?"storm":(c>=71&&c<=77)||c===85||c===86?"snow":"rain";
const wxIcon=(k,sz=18)=>{const w=wx[k];if(!w||!wxOn())return"";return `<span class="wx" title="Πάτρα: ${w.lo}°–${w.hi}°"><svg width="${sz}" height="${sz}" viewBox="0 0 24 24" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WXI[wxKind(w.c)]}</svg><span>${w.hi}°</span></span>`};
wxLoad();setInterval(wxLoad,3*3600e3);
const fmtDur=m=>{const h=Math.floor(m/60),r=m%60;return h?`${h} ώρ${h>1?"ες":"α"}${r?" "+r+"′":""}`:`${r}′`};

/* ---------- Render ---------- */
const V=$("view");
let renderQueued=false;
function scheduleRender(){if(renderQueued)return;renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;if(!drag)render()})}
function render(){
  if(!uid)return;
  const d=parse(cur),y=d.getFullYear(),m=d.getMonth();
  document.querySelectorAll("#seg button,.tb-seg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.view===view||(b.dataset.view==="year"&&view==="quarter"&&!!b.closest(".tb-seg"))));
  {const tb=document.querySelector('.tb-seg [data-view="tasks"]');if(tb){const T0=todayK(),ot=openTasks(),nl=ot.filter(t=>{const dl=taskDeadline(t);return dl&&dl<T0}).length;tb.innerHTML=`<span class="tbl">Εργ.</span>${ot.length?`<i class="tbn${nl?" late":""}">${ot.length}</i>`:""}`;tb.setAttribute("aria-label",`Εργασίες: ${ot.length} ανοιχτές`)}}
  {const mb=$("mmodeBtn");mb.hidden=view!=="month";const md=MMODES.find(x=>x[0]===curMode());if(md)mb.innerHTML=`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${md[2]}</svg>`;$("mmodeMenu").hidden=true}
  const T=$("title");
  if(view==="year")T.innerHTML=`${y}`;
  else if(view==="quarter"){const q0=Math.floor(m/3)*3;T.innerHTML=`${MONTHS_SH[q0]}–${MONTHS_SH[q0+2]} ${y}`}
  else if(view==="month")T.innerHTML=`${MONTHS[m]} ${y}`;
  else if(view==="week"){const s=mondayOf(cur),e=addDays(s,6);T.innerHTML=`${fmtShort(s)} – ${fmtShort(e)} ${e.slice(0,4)}<small>Εβδομάδα ${isoWeek(s)}</small>`}
  else if(view==="day"){const dd=parse(cur);T.innerHTML=isPhone()?`${DOW[(dd.getDay()+6)%7].charAt(0)+DOW[(dd.getDay()+6)%7].slice(1).toLowerCase()} ${dd.getDate()} ${MONTHS_SH[dd.getMonth()]}`:`${esc(fmtLong(cur))}`}
  else if(view==="tasks")T.innerHTML=`Εργασίες`;
  else T.innerHTML=`Από ${esc(fmtShort(todayK()))}`;
  document.body.classList.toggle("nowk",!wkOn());
  renderChips();renderSide();
  document.body.classList.toggle("nopage",!isPhone()&&innerWidth>=1100&&(view==="month"||view==="week"));
  ({year:renderYear,quarter:renderQuarter,month:renderMonth,week:renderWeek,day:renderDay,agenda:renderAgenda,tasks:renderTasks}[view]||renderMonth)();
  fitMonth();
  const sl=V.dataset.slide;if(sl){delete V.dataset.slide;V.classList.remove("in-next","in-prev");void V.offsetWidth;V.classList.add(sl==="next"?"in-next":"in-prev")}
  saveUI();
}
function renderChips(){
  const off=cats.filter(c=>c.show===false).length;const bn=$("chipsOff");bn.hidden=!off&&curSet==="all";bn.textContent=curSet!=="all"?(curSet==="h"?"Ν":"Π"):off||"";$("chipsToggle").title=off?`Ημερολόγια (${off} κρυμμένα)`:"Ημερολόγια";
  $("catChips").innerHTML=`<span class="sets" role="group" aria-label="Σετ ημερολογίων">${SETS.map(([id,lb])=>`<button class="setb" data-set="${id}" aria-pressed="${id===curSet}">${lb}</button>`).join("")}</span>`+UC().map(c=>`<button class="chip${c.show===false?" off":""}" data-chip="${esc(c.id)}" style="--c:${esc(c.color)}" aria-pressed="${c.show!==false}" title="Εμφάνιση/απόκρυψη"><i></i>${svgI(catIcon(c),12)}${esc(c.name)}</button>`).join("")+`<button class="chip manage" data-chip="__manage">Ημερολόγια…</button>`;
}
$("chipsToggle").onclick=()=>{const c=$("catChips"),o=!c.classList.contains("open");c.classList.toggle("open",o);$("chipsToggle").setAttribute("aria-expanded",o)};
$("catChips").addEventListener("click",e=>{
  const sb=e.target.closest("[data-set]");if(sb){curSet=sb.dataset.set;try{localStorage.setItem("planner-set",curSet)}catch(err){}render();return}
  const b=e.target.closest("[data-chip]");if(!b)return;const id=b.dataset.chip;
  if(id==="__manage")return openCats();
  saveCats(cats.map(c=>c.id===id?{...c,show:c.show===false}:c));
});

function cellsFor(y,m){const first=new Date(y,m,1),lead=(first.getDay()+6)%7,days=daysIn(y,m);
  const total=Math.ceil((lead+days)/7)*7,out=[];for(let i=0;i<total;i++)out.push(kOf(new Date(y,m,1-lead+i)));return out}

let heat=true;try{heat=localStorage.getItem("planner-heat")!=="0"}catch(e){}
const yqSwitch=()=>`<div class="yq" role="group" aria-label="Έτος ή τρίμηνο"><button data-view2="year" aria-pressed="${view==="year"}">Έτος</button><button data-view2="quarter" aria-pressed="${view==="quarter"}">Τρίμηνο</button></div>`;
function renderYear(){
  const y=+cur.slice(0,4),E=byDate(key(y,0,1),key(y,11,31)),T=todayK();
  let html=`<div class="yhead">${yqSwitch()}<button class="chip heatb" data-heat aria-pressed="${heat}"><i style="--c:var(--accent)"></i>Πόσο γεμάτη είναι κάθε μέρα</button>${heat?`<span class="heatleg" aria-hidden="true">λίγα<i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i>πολλά</span>`:""}</div><div class="year${heat?" heat":""}">`;
  for(let m=0;m<12;m++){
    html+=`<article class="mini"><h3><button data-month="${key(y,m,1)}">${MONTHS[m]}</button></h3><div class="mgrid">`+DOW.map(d=>`<span class="dow">${d}</span>`).join("");
    for(const k of cellsFor(y,m)){
      if(+k.slice(5,7)-1!==m){html+="<span></span>";continue}
      const h=holOf(k),cls=["md"],evs=E[k]||[];
      if(greenK(k))cls.push("green");if(h)cls.push("hol");if(k===T)cls.push("today");
      if(heat&&evs.length)cls.push("h"+Math.min(4,evs.length));
      const lbl=`${fmtLong(k)}${h?" · "+h.name:""}${evs.length?" · "+evs.map(e=>e.title).join(", "):""}`;
      const dots=!heat&&evs.length?`<span class="dots">${evs.slice(0,3).map(e=>`<i style="--c:${esc(colorOf(e))}"></i>`).join("")}</span>`:"";
      html+=`<button class="${cls.join(" ")}" data-goday="${k}" title="${esc(lbl)}" aria-label="${esc(lbl)}">${+k.slice(8)}${dots}</button>`;
    }
    html+="</div></article>";
  }
  V.innerHTML=html+"</div>";
}
function qCell(k,m,E,T){
  const inM=+k.slice(5,7)-1===m;if(!inM)return `<span class="qc out"></span>`;
  const h=holOf(k),evs=E[k]||[],cls=["qc"];if(greenK(k))cls.push("green");if(k===T)cls.push("today");if(h)cls.push("hol");
  const lab=esc(fmtLong(k)+(h?" · "+h.name:"")+(evs.length?" · "+evs.map(e=>e.title).join(", "):""));
  return `<button class="${cls.join(" ")}" data-goday="${k}" title="${lab}" aria-label="${lab}"><span class="n">${+k.slice(8)}</span><span class="qs">${evs.slice(0,4).map(e=>`<i class="${e.sp?"sp":""}${e.sp&&e.i>0?" cont":""}${e.sp&&e.i<e.sp?" more":""}" style="--c:${esc(colorOf(e))}"><em>${!e.sp||e.i===0||parse(k).getDay()===1?esc(e.title):""}</em></i>`).join("")}</span></button>`;
}
function renderQuarter(){
  const d=parse(cur),y=d.getFullYear(),q0=Math.floor(d.getMonth()/3)*3,T=todayK();
  const E=byDate(key(y,q0,1),addDays(key(y,q0+2,daysIn(y,q0+2)),7));
  let html=`<div class="yhead">${yqSwitch()}</div><div class="quarter">`;
  for(let m=q0;m<q0+3;m++){
    const cells=cellsFor(y,m),n=new Set();cells.forEach(k=>{if(+k.slice(5,7)-1===m)(E[k]||[]).forEach(e=>n.add(e.id+e.occ))});
    html+=`<section class="qm"><h3><button data-month="${key(y,m,1)}">${MONTHS[m]}</button><small>${n.size?n.size+" events":""}</small></h3><div class="qg">${DOW.map(x=>`<span class="dow">${x}</span>`).join("")}${cells.map(k=>qCell(k,m,E,T)).join("")}</div></section>`;
  }
  V.innerHTML=html+"</div>";
}

function chip(e,cls=""){
  const cont=e.sp&&e.i>0, span=e.sp>0;
  const lbl=span?`${cont?"◂ ":""}${iconOf(e)}${esc(e.title)}${e.i<e.sp?" ▸":""}`:`${iconOf(e)}${e.start?`<b>${e.start}</b> `:""}${mk(e)}${esc(dT(e))}`;
  const cc=catOf(e),tip=[e.title,e.start?(e.end?`${e.start}–${e.end}`:e.start):"",e.location||"",cc?cc.name:""].filter(Boolean).join("\n");
  return `<span class="ev${span?" span":""}${cont?" cont":""} ${cls}" data-tip="${esc(tip)}" style="--c:${esc(colorOf(e))}" data-ev="${esc(e.id)}" data-occ="${e.occ}" data-day="${e.day}" data-drag="day">${lbl}</span>`;
}
function renderMonth(){
  const d=parse(cur),y=d.getFullYear(),m=d.getMonth(),cells=cellsFor(y,m),E=byDate(cells[0],cells[cells.length-1]),T=todayK(),mode=curMode();
  if(!selDay||+selDay.slice(5,7)-1!==m||+selDay.slice(0,4)!==y)selDay=(+T.slice(5,7)-1===m&&+T.slice(0,4)===y)?T:key(y,m,1);
  let n=0;
  const fill=!isPhone()&&innerWidth>=1100&&mode!=="list";
  const cw0=mondayOf(T),cw1=addDays(cw0,6);
  let html=`<div class="month m-${mode}${fill?" fill":""}" style="--rows:${cells.length/7}"><span class="wkn hd"></span>`+DOW.map(x=>`<span class="dow">${x}</span>`).join("");
  for(const k of cells){
    const inM=+k.slice(5,7)-1===m,h=holOf(k),evs=E[k]||[],cls=["cell"],tk=tasksFor(k).filter(t=>!t.done).length,nt=notes[k]&&notes[k].text;
    if(greenK(k))cls.push("green");if(!inM)cls.push("out");if(k===T)cls.push("today");if(h)cls.push("hol");if(mode==="list"&&k===selDay)cls.push("sel");
    if(k<T)cls.push("past");if(k>=cw0&&k<=cw1)cls.push("cw");{const wd=parse(k).getDay();if(wd===0||wd===6)cls.push("we")}
    if(parse(k).getDay()===1)html+=`<span class="wkn">${isoWeek(k)}</span>`;
    if(inM)n+=evs.filter(e=>e.i===0).length;
    const lab=esc(fmtLong(k)+(h?" · "+h.name:"")+(evs.length?" · "+evs.map(e=>e.title).join(", "):""));
    let body="";
    if(mode==="compact"||mode==="list"){
      {const DM=12,n0=evs.length,sh=n0>DM?evs.slice(0,DM-2):evs;body=n0?`<span class="dots${n0>10?" s2":n0>8?" s3":n0>7?" s4":""}">${sh.map(e=>`<i class="${isDone(e)?"dn":""}" style="--c:${esc(colorOf(e))}"></i>`).join("")}${n0>DM?`<b>+${n0-DM+2}</b>`:""}</span>`:""}
    }else if(mode==="stacked"){
      body=`<span class="stack">${evs.slice(0,5).map(e=>`<i class="${e.sp?"sp":""}${e.sp&&e.i>0?" cont":""}" style="--c:${esc(colorOf(e))}"></i>`).join("")}</span>${evs.length>5?`<span class="more">+${evs.length-5}</span>`:""}`;
    }else{
      const lim=isPhone()?5:fill?Math.max(2,Math.floor(((innerHeight-(document.querySelector("header.bar").offsetHeight||60)-190)/(cells.length/7)-32)/21)):4;
      body=`${evs.slice(0,lim).map(e=>chip(e)).join("")}${evs.length>lim?`<span class="more">+${evs.length-lim}${isPhone()?"":" ακόμη"}</span>`:""}`;
    }
    const attr=mode==="list"?`data-pick="${k}"`:`data-goday="${k}" data-drop="${k}"`;
    html+=`<div class="${cls.join(" ")}" ${attr} role="button" tabindex="0" aria-label="${lab}"><span class="top"><span class="num">${+k.slice(8)}</span>${mode==="details"&&holLabel(h)?`<span class="hname htop" title="${esc(h.name)}">${esc(holLabel(h))}</span>`:""}${mode!=="list"&&tk?`<span class="badge" title="Εκκρεμότητες">☐ ${tk}</span>`:""}${inM&&!isPhone()?`<span class="mwx">${wxIcon(k,14)}</span>`:""}${mode!=="list"&&nt?`<span class="badge" title="Σημειώσεις">✎</span>`:""}</span>${body}</div>`;
  }
  html+="</div>";
  const sw=`<div class="mmodes" role="group" aria-label="Τρόπος προβολής μήνα">${MMODES.map(([id,lb,ic])=>`<button data-mmode="${id}" aria-pressed="${id===mode}" title="${lb}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${ic}</svg><span>${lb}</span></button>`).join("")}</div>`;
  V.innerHTML=`<div class="mhead"><h2>${MONTHS[m]} <span class="yr">${y}</span></h2><span class="count">${n?`${n} event${n>1?"s":""}`:""}</span>${sw}</div>`+html+(mode==="list"?dayPanel(selDay,E):"");
}
function dayPanel(k,E){
  E=E||byDate(k,k);
  const d=parse(k),h=holOf(k),evs=(E[k]||[]).slice().sort((a,b)=>(a.start||"").localeCompare(b.start||"")),ts=tasksFor(k),nt=(notes[k]&&notes[k].text)||"",T=todayK();
  const rel=k===T?"Σήμερα":k===addDays(T,1)?"Αύριο":k===addDays(T,-1)?"Χθες":DOW_LONG[d.getDay()];
  let html=`<section class="dpanel"><header><div><span class="rel">${rel}</span><h3>${d.getDate()} ${MONTHS_SH[d.getMonth()]} ${d.getFullYear()}</h3>${wxIcon(k,20)}</div><div class="dpa"><button class="btn icon" data-newday="${k}" aria-label="Νέο event αυτή τη μέρα">+</button><button class="btn" data-goday="${k}">Ημέρα ›</button></div></header>`;
  if(h)html+=`<div class="dp-hol">${esc(h.name)}</div>`;
  if(evs.length){
    html+=`<div class="dp-evs">`;let lastEnd=null;
    for(const e of evs){const c=catOf(e);
      if(e.start&&!e.sp){const s0=toMin(e.start);if(lastEnd!=null&&s0-lastEnd>=30)html+=`<div class="dp-gap"><span>ελεύθερο ${fmtDur(s0-lastEnd)}</span></div>`;const en=e.end?toMin(e.end):s0+DUR;lastEnd=Math.max(lastEnd??0,en)}
      const tm=e.sp?`<b>${e.i+1}/${e.sp+1}</b><small>μέρες</small>`:e.start?`<b>${e.start}</b><small>${e.end||""}</small>`:`<b class="ad1">Ολοήμ.</b>`;
      html+=`<button class="dp-ev" data-ev="${esc(e.id)}" data-occ="${e.occ}" style="--c:${esc(colorOf(e))}"><span class="tm">${tm}</span><span class="bub">${svgI(e.icon||catIcon(c),16)}</span><span class="tx"><b>${mk(e)}${esc(dT(e))}</b><small>${esc([c&&c.name,e.location||e.address].filter(Boolean).join(" · "))}</small></span></button>`}
    html+=`</div>`;
  }else if(!h)html+=`<p class="dp-empty">Ελεύθερη μέρα. Πάτα + για νέο event.</p>`;
  const open=ts.filter(t=>!t.done);
  if(ts.length)html+=`<h4>Εκκρεμότητες${open.length?` · ${open.length}`:""}</h4><ul class="tasks">${ts.map(taskItem).join("")}</ul>`;
  if(nt)html+=`<h4>Σημείωση</h4><p class="dp-note" data-goday="${k}">${esc(nt.length>220?nt.slice(0,220)+"…":nt)}</p>`;
  return html+`</section>`;
}
/* ----- Εργασίες (to-do list with time windows) ----- */
const WINS=[["now","Άμεσα",0],["d3","Εντός 1–3 ημερών",3],["week","Αυτή την εβδομάδα",7],["month","Αυτόν τον μήνα",31],["some","Κάποια στιγμή",null]];
const winName=w=>(WINS.find(x=>x[0]===w)||WINS[0])[1];
let tAddWin="now",tShowDone=false;
const createdK=t=>{const d=new Date(t.created||Date.now());return kOf(d)};
function taskDeadline(t){
  if(t.due)return t.due;if(t.date)return t.date;
  const w=WINS.find(x=>x[0]===(t.win||"now"));if(!w||w[2]==null)return "";
  return addDays(createdK(t),w[2]);
}
function taskBucket(t,T){
  if(t.imp&&!t.done){const d0=taskDeadline(t);if(!(d0&&d0<T))return "now"}
  const dl=taskDeadline(t);
  if(dl&&dl<T)return "late";
  if(t.win==="now"&&!t.due&&!t.date)return "now";
  if(!dl)return "some";
  const n=diffDays(dl,T);
  return n<=0?"today":n<=3?"d3":n<=7?"week":n<=31?"month":"later";
}
const BUCKETS=[["late","Εκπρόθεσμες"],["now","Άμεσα"],["today","Σήμερα"],["d3","Εντός 1–3 ημερών"],["week","Αυτή την εβδομάδα"],["month","Αυτόν τον μήνα"],["later","Αργότερα"],["some","Κάποια στιγμή"]];
const BUCKET_WIN={now:"now",today:"now",d3:"d3",week:"week",month:"month",later:"month",some:"some",late:"now"};
function openTasks(){return Object.entries(tasks).map(([id,t])=>({id,...t})).filter(t=>!t.done)}
function taskRow(t,T){
  const dl=taskDeadline(t),late=dl&&dl<T,c=t.cat?cats.find(x=>x.id===t.cat):null;
  const dd=dl?parse(dl):null;
  const when=late?`<span class="tlate">εκκρεμεί ${diffDays(T,dl)} μέρ${diffDays(T,dl)===1?"α":"ες"}</span>`:dl?`έως ${DOW[(dd.getDay()+6)%7]} ${dd.getDate()} ${MONTHS_SH[dd.getMonth()]}${t.due&&t.time?", "+t.time:""}`:"";
  return `<li class="trow${t.done?" done":""}${late?" late":""}${t.imp?" imp":""}" data-task="${esc(t.id)}" draggable="true" style="--c:${esc(c?c.color:NOCAT)}"><button class="ck" data-tck aria-label="${t.done?"Ξανά σε εκκρεμότητα":"Ολοκληρώθηκε"}"><span>${t.done?"✓":""}</span></button><span class="tmain" data-topen><span class="tt2">${t.imp?'<span class="impm">!</span>':""}${t.icon||(c&&catIcon(c))?`<span class="tic">${svgI(t.icon||catIcon(c),14)}</span>`:""}${esc(t.title)}</span><small>${c?`<i class="cdot"></i>${esc(c.name)} · `:""}${when}${t.note?(when||c?" · ✎":"✎"):""}</small></span><button class="x" data-tdel aria-label="Διαγραφή">×</button></li>`;
}
function renderTasks(){
  const T=todayK(),all=openTasks(),groups={};
  for(const t of all)(groups[taskBucket(t,T)]=groups[taskBucket(t,T)]||[]).push(t);
  for(const g of Object.values(groups))g.sort((a,b)=>(b.imp?1:0)-(a.imp?1:0)||(taskDeadline(a)||"9").localeCompare(taskDeadline(b)||"9")||(a.created||0)-(b.created||0));
  const done=Object.entries(tasks).map(([id,t])=>({id,...t})).filter(t=>t.done&&t.doneDate>=addDays(T,-7)).sort((a,b)=>(b.doneDate||"").localeCompare(a.doneDate||""));
  let h=`<div class="tview"><form class="tquick" id="tQuick"><input id="tNew" placeholder="Νέα εργασία… (Enter)" maxlength="200" aria-label="Νέα εργασία" autocomplete="off"><div class="twins" role="group" aria-label="Πότε">${WINS.map(([id,lb])=>`<button type="button" data-twin="${id}" aria-pressed="${id===tAddWin}">${lb}</button>`).join("")}</div><button class="btn primary" type="submit">Προσθήκη</button></form>
  ${(()=>{const bt=Object.entries(tasks).filter(([,t])=>t.uid&&t.imp&&!t.impBy&&!t.done),be=Object.entries(events).filter(([,e])=>e.uid&&e.imp&&!e.impBy);const n=bt.length+be.length;return n?`<div class="impfix"><span>❗ ${n} από όσα εισήχθησαν από το iCloud έγιναν σημαντικά λόγω του * στον τίτλο.</span><button class="btn" data-impfix="off">Αφαίρεση του ❗</button><button class="btn" data-impfix="keep">Να μείνουν σημαντικά</button></div>`:""})()}
  <p class="tsum">${all.length} ανοιχτ${all.length===1?"ή εργασία":"ές εργασίες"}${groups.late?` · <b class="tlate">${groups.late.length} εκπρόθεσμ${groups.late.length===1?"η":"ες"}</b>`:""}</p><div class="tgrid" style="${(()=>{const n=BUCKETS.filter(([b])=>(groups[b]||[]).length||!["late","later","today"].includes(b)).length;return `--n:${n};--n2:${Math.ceil(n/2)}`})()}">`;
  for(const[b,lb]of BUCKETS){const g=groups[b]||[];if(!g.length&&(b==="late"||b==="later"||b==="today"))continue;
    h+=`<section class="tgroup g-${b}" data-tdrop="${b}"><h3>${lb}<span>${g.length||""}</span></h3><ul class="tlist">${g.map(t=>taskRow(t,T)).join("")||`<li class="tempty">Σύρε εδώ ή πρόσθεσε από πάνω.</li>`}</ul></section>`}
  h+=`</div><section class="tgroup g-done"><h3><button class="tdonebtn" data-tdone>${tShowDone?"▾":"▸"} Ολοκληρωμένες τις τελευταίες 7 μέρες<span>${done.length||""}</span></button></h3>${tShowDone?`<ul class="tlist">${done.map(t=>taskRow(t,T)).join("")||'<li class="tempty">Καμία ακόμα.</li>'}</ul>`:""}</section></div>`;
  V.innerHTML=h;
  $("tQuick").onsubmit=e=>{e.preventDefault();const v=$("tNew").value.trim();if(!v)return;saveTask(newId("t"),{title:v,win:tAddWin,done:false,doneDate:"",created:Date.now()});$("tNew").value="";setTimeout(()=>$("tNew")&&$("tNew").focus(),60)};
  V.querySelectorAll("[data-twin]").forEach(b=>b.onclick=()=>{tAddWin=b.dataset.twin;V.querySelectorAll("[data-twin]").forEach(x=>x.setAttribute("aria-pressed",x===b));$("tNew").focus()});
  V.querySelector("[data-tdone]").onclick=()=>{tShowDone=!tShowDone;render()};
  V.querySelectorAll("[data-impfix]").forEach(b=>b.onclick=()=>{const off=b.dataset.impfix==="off";
    for(const[id,t]of Object.entries(tasks))if(t.uid&&t.imp&&!t.impBy&&!t.done)saveTask(id,off?{...t,imp:false,title:t.title.replace(/\s*\*+\s*$/,"")}:{...t,impBy:"user"});
    for(const[id,e]of Object.entries(events))if(e.uid&&e.imp&&!e.impBy)saveEvent(id,off?{...e,imp:false}:{...e,impBy:"user"});
    toast(off?"Αφαιρέθηκε το ❗":"Έμειναν σημαντικά")});
  let dragId=null;
  V.querySelectorAll(".trow[draggable]").forEach(r=>{r.ondragstart=e=>{dragId=r.dataset.task;e.dataTransfer.effectAllowed="move";r.classList.add("dragging")};r.ondragend=()=>r.classList.remove("dragging")});
  V.querySelectorAll("[data-tdrop]").forEach(g=>{g.ondragover=e=>{if(dragId){e.preventDefault();g.classList.add("over")}};g.ondragleave=()=>g.classList.remove("over");
    g.ondrop=e=>{e.preventDefault();g.classList.remove("over");const t=tasks[dragId];if(!t)return;const w=BUCKET_WIN[g.dataset.tdrop];const nt={...t,win:w,created:Date.now()};delete nt.due;delete nt.date;saveTask(dragId,nt);dragId=null}});
}
function openTask(id,preset){
  const t=id?tasks[id]:null,v=t||preset||{title:"",win:"now",done:false,doneDate:"",created:Date.now()};
  const tc0=cats.find(c=>c.id===(v.cat||"")),tcol=tc0?tc0.color:NOCAT;
  dlg(`<span id="dlgTT">${v.title?esc(v.title):(t?"Εργασία":"Νέα εργασία")}</span>`,"",`<form id="tf" novalidate class="evf tkf">
    <div class="evtop" id="evTop" style="--c:${esc(tcol)}"><input id="tTitle" class="evtitle" value="${esc(v.title||"")}" maxlength="200" required placeholder="Νέα εργασία" aria-label="Τίτλος" autocomplete="off">
    <div class="evflags"><label class="flag fimp tflag" title="Κόκκινη, πρώτη στα «Άμεσα»"><input type="checkbox" id="tImp" ${v.imp?"checked":""}>❗ <span>Σημαντική</span></label></div></div>
    <div class="evcats">${catPicker(v.cat||"")}</div>
    <div class="evlist"><div class="evcard">
    <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span><label class="lname" for="tWin">Πότε</label><select id="tWin" class="lsel">${WINS.map(([w,l])=>`<option value="${w}" ${w===(v.win||"now")?"selected":""}>${l}</option>`).join("")}</select></div>
    <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></span><span class="lname">Προθεσμία</span><div class="lgrow tdate">${dateField("tDue","Προθεσμία (προαιρετικά)",v.due||v.date||"")}</div></div>
    <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><span class="lname">Ώρα</span><div class="lgrow ttime"><span class="whidden" aria-hidden="true">${timeField("tTime","Ώρα",v.time||"")}</span><input class="wpart wtime" id="tTimeT" data-tfor="tTime" value="${esc(v.time||"")}" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="--:--" aria-label="Ώρα"><span class="kbd thint">χωρίς ώρα = όλη μέρα</span></div></div>
    <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg></span>${alertBox(tEff(v),true)}</div>
    <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg></span>${iconField(v.icon||"")}</div>
    <div class="lrow lnote"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></span><textarea id="tNote" class="nbox" rows="3" maxlength="2000" placeholder="Σημείωση" aria-label="Σημείωση">${esc(v.note||"")}</textarea></div>
    </div></div>
    ${t?`<p class="kbd tcreated">Δημιουργήθηκε ${esc(fmtShort(createdK(v)))}${taskDeadline(v)?` · προθεσμία ${esc(fmtShort(taskDeadline(v)))}`:""}</p>`:""}
    <div class="actions">${t?'<button type="button" class="btn icon ghost-del left" id="tDel" aria-label="Διαγραφή" title="Διαγραφή">'+TRASH+'</button><button type="button" class="btn quiet" id="tEv">Κάνε την event</button>':'<span style="flex:1"></span>'}<button type="button" class="btn" data-close>Άκυρο</button><button class="btn primary" type="submit">Αποθήκευση</button></div></form>`,"evdlg");
  wireDate("tDue");wireAlerts();wireIcon();
  {const tf=$("tf");tf.addEventListener("change",e=>{if(e.target.name==="cat"){const c=cats.find(x=>x.id===e.target.value);$("evTop").style.setProperty("--c",c?c.color:NOCAT);icDef()}});
   tf.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();tf.requestSubmit()}});
   M.querySelectorAll("[data-info]").forEach(b=>b.onclick=()=>{const p=b.closest(".alertbox").querySelector(".al-hint");p.hidden=!p.hidden});
   const nA=()=>{const n=$("tNote");n.style.height="auto";n.style.height=Math.min(320,Math.max(70,n.scrollHeight+2))+"px"};$("tNote").addEventListener("input",nA);setTimeout(nA,0);icDef()}
  wireTimeInputs(M);
  $("tf").onsubmit=e=>{e.preventDefault();const title=$("tTitle").value.trim();if(!title)return;
    if(badTime(M)){const t=$("tTimeT");t.classList.add("bad");t.focus();toast("Η ώρα δεν είναι σωστή. Γράψε τη σαν 17:15 (ή 1715).");return}
    if(!$("tTimeT").value.trim())setTime("tTime","");const due=readDate("tDue"),tm=readTime("tTime");
    const nt={...v,title,win:$("tWin").value,note:$("tNote").value.trim(),cat:(M.querySelector('input[name=cat]:checked')||{}).value||"",imp:$("tImp").checked,...($("tImp").checked?{impBy:"user"}:{}),...readAlerts(),icon:$("fIcon").value};
    if(due)nt.due=due;else delete nt.due;delete nt.date;
    if(due&&tm)nt.time=tm;else delete nt.time;
    if(t&&t.win!==nt.win&&!due)nt.created=Date.now();
    saveTask(id||newId("t"),nt);close();toast("Η εργασία αποθηκεύτηκε")};
  if(t){$("tDel").onclick=()=>{const bak={...t};removeTask(id);close();toast("Η εργασία διαγράφηκε",()=>saveTask(id,bak))};
    $("tEv").onclick=()=>{close();const dk=v.due||v.date||taskDeadline(v)||todayK(),st=v.time||"09:00";openEdit(null,dk,{title:v.title,date:dk,endDate:"",start:st,end:fromMin(Math.min(toMin(st)+DUR,1439)),note:v.note||"",location:"",address:"",lat:null,lon:null,url:"",alert1:-1,alert2:-1,cat:v.cat||"",hex:"",repeat:"none",until:"",icon:v.icon||"",...(v.imp?{imp:true,impBy:"user"}:{}),fromTask:id});toast("Διάλεξε ώρα και πάτα Αποθήκευση. Η εργασία θα φύγει από τις Εργασίες.")}}
  setTimeout(()=>$("tTitle")&&!t&&$("tTitle").focus(),40);
}

/* ----- Desktop sidebar ----- */
let lastCalView="month";let sideOn=true,sideMonth=null,sideCfgOpen=false;
const VNAME={year:"Έτος",quarter:"Τρίμηνο",month:"Μήνας",week:"Εβδομάδα",day:"Ημέρα",agenda:"Λίστα",tasks:"Εργασίες"};
let sideV={};try{sideV=JSON.parse(localStorage.getItem("planner-sidev")||"{}")}catch(e){}
const vkey=()=>VNAME[view]?view:"month";
const sideCfgOf=()=>{const k=vkey();if(!sideV[k])sideV[k]={on:sideOn?1:0,...sideCfg};return sideV[k]};
const saveSideV=()=>{try{localStorage.setItem("planner-sidev",JSON.stringify(sideV))}catch(e){}};
let sideCfg={cal:1,cats:1,tasks:1,up:0};try{Object.assign(sideCfg,JSON.parse(localStorage.getItem("planner-sidecfg")||"{}"));if(!localStorage.getItem("planner-up136")){sideCfg.up=0;localStorage.setItem("planner-up136","1");localStorage.setItem("planner-sidecfg",JSON.stringify(sideCfg))}}catch(e){}try{sideOn=localStorage.getItem("planner-side")!=="0"}catch(e){}
const sideWanted=()=>innerWidth>=1100;
const GEAR=`<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>`;
function renderSide(){
  const sideCfg=sideCfgOf(),sOn=!!sideCfg.on;
  document.body.classList.toggle("side-on",sOn);$("sideBtn").setAttribute("aria-pressed",sOn);
  const S=$("side");if(!sOn||!sideWanted()){S.innerHTML="";return}
  const T=todayK(),base=sideMonth||cur,d=parse(base),y=d.getFullYear(),m=d.getMonth(),cells=cellsFor(y,m),E=byDate(cells[0],cells[cells.length-1]);
  const wk0=view==="week"?mondayOf(cur):null,wk1=wk0?addDays(wk0,6):null;
  if(view!=="tasks")lastCalView=view;
  const ot0=openTasks().length;
  let h=`<div class="snav" role="group" aria-label="Μετάβαση"><button data-snav="cal" aria-pressed="${view!=="tasks"}">${svgI("cal",17)}<span>Ημερολόγιο</span></button><button data-snav="tasks" aria-pressed="${view==="tasks"}">${svgI("check",17)}<span>Εργασίες</span>${ot0?`<i>${ot0}</i>`:""}</button><button class="scfgb" data-scfg aria-expanded="${sideCfgOpen}" title="Τι δείχνει η στήλη" aria-label="Τι δείχνει η στήλη">${GEAR}</button></div>`;
  const SC=[["cal","Μικρό ημερολόγιο"],["cats","Ημερολόγια και σετ"],["tasks","Εργασίες"],["up","Επόμενα events"]];
  if(sideCfgOpen)h+=`<div class="scfg"><div class="scfgh">Στη στήλη, στην προβολή <b>${VNAME[vkey()]}</b>:</div><div class="scfgl">${SC.map(([k2,l])=>`<label class="chk"><input type="checkbox" data-sc="${k2}" ${sideCfg[k2]?"checked":""}> ${l}</label>`).join("")}</div><div class="scfgn">Κάθε προβολή θυμάται τις δικές της επιλογές. Το κουμπί πάνω αριστερά κρύβει όλη τη στήλη.</div></div>`;
  h+=`<div class="sbox${sideCfg.cal?"":" off"}"><div class="minihead"><button class="btn icon" data-smini="${m===0?key(y-1,11,1):key(y,m-1,1)}" aria-label="Προηγούμενος μήνας">‹</button><span>${MONTHS[m]} ${y}</span><button class="btn icon" data-smini="${m+1>11?key(y+1,0,1):key(y,m+1,1)}" aria-label="Επόμενος μήνας">›</button></div><div class="minical">${DOW.map(x=>`<span class="dow">${x}</span>`).join("")}${cells.map(c=>`<button data-sgo="${c}" class="${[c===cur&&view!=="week"?"sel":"",wk0&&c>=wk0&&c<=wk1?"wk":"",c===T?"today":"",greenK(c)?"green":"",+c.slice(5,7)-1!==m?"out":"",(E[c]||[]).length?"has":""].join(" ")}">${+c.slice(8)}</button>`).join("")}</div></div>`;
  h+=`<div class="sbox sb-cats${sideCfg.cats?"":" off"}"><h4>Ημερολόγια <button data-smanage>Επεξεργασία</button></h4><span class="sets" role="group" aria-label="Σετ ημερολογίων">${SETS.map(([id,lb])=>`<button class="setb" data-set="${id}" aria-pressed="${id===curSet}">${lb}</button>`).join("")}</span><button class="impf" data-imponly aria-pressed="${impOnly}">❗ Μόνο σημαντικά</button>${UC().map(c=>{const inSet=curSet==="all"||grpOf(c)===curSet||grpOf(c)==="b";return `<button class="scat${inSet?"":" dim"}" title="${esc(c.name)}" data-chip="${esc(c.id)}" style="--c:${esc(c.color)}" aria-pressed="${c.show!==false}"><span class="bx${c.show!==false?" on":""}"></span>${svgI(catIcon(c),15)}<span>${esc(c.name)}</span></button>`}).join("")}</div>`;
  const ot=openTasks(),late=ot.filter(t=>taskBucket(t,T)==="late"),BO=Object.fromEntries(BUCKETS.map(([b],i)=>[b,i]));
  /* v13.7: all open tasks, in the order of the task groups; the list scrolls inside the box */
  const show=ot.slice().sort((a,b)=>BO[taskBucket(a,T)]-BO[taskBucket(b,T)]||(b.imp?1:0)-(a.imp?1:0)||(taskDeadline(a)||"9").localeCompare(taskDeadline(b)||"9")||(a.created||0)-(b.created||0));
  h+=`<div class="sbox sb-tasks${sideCfg.tasks?"":" off"}"><h4>Εργασίες · ${ot.length}${late.length?` <span class="tlate">${late.length} εκπρόθ.</span>`:""}<button data-gotasks>Όλες ›</button></h4>${show.length?`<ul class="tlist small">${show.map(t=>taskRow(t,T)).join("")}</ul>`:`<p class="sempty">Καμία ανοιχτή εργασία. 👏</p>`}<form class="tadd" id="sTaskAdd"><input id="sTaskNew" placeholder="Νέα εργασία (Άμεσα)" maxlength="200" aria-label="Νέα εργασία"><button class="btn" type="submit" aria-label="Προσθήκη">+</button></form></div>`;
  const now=nowDate(),nm=now.getHours()*60+now.getMinutes(),UE=byDate(T,addDays(T,14)),up=[];
  for(let i=0;i<=14&&up.length<5;i++){const k=addDays(T,i);for(const e of (UE[k]||[])){if(e.sp&&e.i>0)continue;if(i===0&&e.start&&!e.sp&&(e.end?toMin(e.end):toMin(e.start)+DUR)<nm)continue;up.push(e);if(up.length>=5)break}}
  h+=`<div class="sbox sb-up${sideCfg.up?"":" off"}"><h4>Επόμενα</h4>${up.length?'<div class="supl">'+up.map(e=>{const c=catOf(e),dd=parse(e.day),rel=e.day===T?"Σήμερα":e.day===addDays(T,1)?"Αύριο":`${DOW[(dd.getDay()+6)%7]} ${dd.getDate()}/${dd.getMonth()+1}`;return `<button class="supc" data-ev="${esc(e.id)}" data-occ="${e.occ}" style="--c:${esc(colorOf(e))}"><span class="d">${rel}<b>${e.sp||!e.start?"ολοήμ.":e.start}</b></span><span class="bub">${svgI(c?catIcon(c):"dot",13)||svgI("dot",13)}</span><span class="t">${mk(e)}${esc(e.title)}<small>${esc(c?c.name:"Χωρίς ημερολόγιο")}</small></span></button>`}).join("")+'</div>':`<p class="sempty">Τίποτα τις επόμενες 2 εβδομάδες.</p>`}</div>`;
  S.innerHTML=h;
  S.querySelectorAll("[data-sc]").forEach(c=>c.onchange=()=>{sideCfg[c.dataset.sc]=c.checked?1:0;saveSideV();renderSide()});
  $("sTaskAdd").onsubmit=e=>{e.preventDefault();const t=$("sTaskNew").value.trim();if(!t)return;saveTask(newId("t"),{title:t,win:"now",done:false,doneDate:"",created:Date.now()});setTimeout(()=>$("sTaskNew")&&$("sTaskNew").focus(),60)};
}
$("side").addEventListener("click",e=>taskClick(e),true);
$("side").addEventListener("click",e=>{
  if(e.target.closest("[data-imponly]")){impOnly=!impOnly;try{localStorage.setItem("planner-imponly",impOnly?"1":"0")}catch(err){}render();return}
  const sm=e.target.closest("[data-smini]");if(sm){sideMonth=sm.dataset.smini;renderSide();return}
  const sg=e.target.closest("[data-sgo]");if(sg){const k=sg.dataset.sgo;cur=k;selDay=k;sideMonth=null;if(view==="year"||view==="quarter"||view==="agenda"||view==="tasks")view="day";render();return}
  if(e.target.closest("[data-smanage]"))return openCats();
  const sn=e.target.closest("[data-snav]");if(sn){view=sn.dataset.snav==="tasks"?"tasks":(lastCalView||"month");render();scrollTo(0,0);return}
  if(e.target.closest("[data-gotasks]")){view="tasks";render();scrollTo(0,0);return}
  if(e.target.closest("[data-scfg]")){sideCfgOpen=!sideCfgOpen;renderSide();return}
  const sb=e.target.closest("[data-set]");if(sb){curSet=sb.dataset.set;try{localStorage.setItem("planner-set",curSet)}catch(err){}render();return}
  const ch=e.target.closest("[data-chip]");if(ch){const id=ch.dataset.chip;saveCats(cats.map(c=>c.id===id?{...c,show:c.show===false}:c));return}
  const ev=e.target.closest("[data-ev]");if(ev){openEdit(ev.dataset.ev,ev.dataset.occ);return}
});
$("sideBtn").onclick=()=>{const c=sideCfgOf();c.on=c.on?0:1;saveSideV();render()};
{let rT,lastW=innerWidth;addEventListener("resize",()=>{clearTimeout(rT);rT=setTimeout(()=>{document.documentElement.style.setProperty("--hdr",document.querySelector("header.bar").offsetHeight+"px");if(innerWidth!==lastW){lastW=innerWidth;render()}else fitMonth()},150)})}
setTimeout(()=>document.documentElement.style.setProperty("--hdr",document.querySelector("header.bar").offsetHeight+"px"),300);

/* ----- Timeline (week & day) ----- */
function layoutDay(items){
  // items: {s,e}; assigns col and cols so overlapping events sit side by side
  items.sort((a,b)=>a.s-b.s||b.e-a.e);
  let group=[],groupEnd=-1;
  const flush=()=>{const cols=[];for(const it of group){let c=cols.findIndex(end=>end<=it.s);if(c<0){c=cols.length;cols.push(0)}cols[c]=it.e;it.col=c}for(const it of group)it.cols=cols.length;group=[]};
  for(const it of items){if(it.s>=groupEnd&&group.length)flush();group.push(it);groupEnd=Math.max(groupEnd,it.e)}
  if(group.length)flush();return items;
}
let tlRange={start:DAY_START,end:DAY_END};
function fitMonth(){const g=V.querySelector(".month.fill");if(!g||isPhone()||innerWidth<1100)return;const top=g.getBoundingClientRect().top+scrollY;g.style.height=Math.max(480,innerHeight-top-14)+"px"}
const VIEW_FROM=7,VIEW_TO=19,AD_MAX=3,VIEW_OPEN=6.5;let tlKey="",tlTop=0,tlAuto=true,adOpen=false;
function tlAfter(days){
  const sc=V.querySelector(".tl-scroll");if(!sc)return;
  const hd=sc.querySelector(".hd"),ad=sc.querySelector(".ad"),gut=sc.querySelector(".gut");if(hd)sc.style.setProperty("--hdh",hd.offsetHeight+"px");
  const key=days[0]+"|"+days.length+"|"+view,stick=(hd?hd.offsetHeight:0)+(ad?ad.offsetHeight:0);
  const target=Math.max(0,(gut?gut.getBoundingClientRect().top-sc.getBoundingClientRect().top+sc.scrollTop:0)+VIEW_OPEN*60*PXM-stick-8);
  if(key!==tlKey||tlAuto){sc.scrollTop=target;tlAuto=true}else sc.scrollTop=tlTop; // keep opening at 07:00 until the user scrolls
  tlKey=key;tlTop=sc.scrollTop;
  sc.addEventListener("scroll",()=>{tlTop=sc.scrollTop;if(Math.abs(sc.scrollTop-target)>2)tlAuto=false},{passive:true});
}
function timeline(days){
  const E=byDate(days[0],days[days.length-1]),T=todayK();
  {const ds=new Set(days);for(const t of openTasks()){if(!t.due||!ds.has(t.due))continue;if(!visible({cat:t.cat||""}))continue;if(!t.time)continue;/* tasks without a time stay in the side list, not in the all-day row */
    (E[t.due]=E[t.due]||[]).push({id:"task:"+t.id,occ:t.due,day:t.due,i:0,sp:0,title:"☐ "+t.title,cat:t.cat||"",start:t.time||"",end:t.time?fromMin(Math.min(toMin(t.time)+30,1439)):"",isTask:true,icon:t.icon,imp:t.imp,impBy:"user"})}}
  const minH=0,maxH=24; // all 24 hours; the view opens scrolled to VIEW_FROM–VIEW_TO
  tlRange={start:minH,end:maxH};
  const allBy={};for(const k of days)allBy[k]=(E[k]||[]).filter(e=>!isTimed(e)).sort((a,b)=>(a.isTask?1:0)-(b.isTask?1:0));
  const maxAll=Math.max(0,...days.map(k=>allBy[k].length)),adRows=adOpen?maxAll:Math.min(maxAll,AD_MAX);
  PXM=(!isPhone()&&innerWidth>=1100)?Math.max(0.8,Math.min(1.6,(innerHeight-(document.querySelector("header.bar").offsetHeight||60)-215-Math.max(0,adRows-1)*21)/((VIEW_TO-VIEW_FROM)*60))):0.8;
  const hh=60*PXM,H=(maxH-minH)*hh,n=days.length;
  let html=`<div class="tl-wrap"><div class="tl-scroll"><div class="tl n${n}" style="--n:${n};--colmin:${n>1?"96px":"200px"};--hh:${hh}px">`;
  {const m0=+days[0].slice(5,7)-1,m1=+days[n-1].slice(5,7)-1;html+=`<div class="corner">${n>1?`<span class="cmon${m1!==m0?" two":""}">${MONTHS_SH[m0]}${m1!==m0?"–"+MONTHS_SH[m1]:""}</span><span class="cwk">ΕΒΔ ${isoWeek(days[0])}</span>`:""}</div>`}
  for(const k of days){
    const d=parse(k),h=holOf(k),tk=tasksFor(k).filter(t=>!t.done).length;
    html+=`<div class="hd${k===T?" today":""}${greenK(k)?" green":""}"><button class="dn" data-goday="${k}" aria-label="${esc(fmtLong(k))}"><span class="d1">${DOW[(d.getDay()+6)%7]}</span> <span class="d2">${d.getDate()}</span>${n>1&&d.getDate()===1?`<span class="d3">${MONTHS_SH[d.getMonth()]}</span>`:""}${wxIcon(k,15)}${holLabel(h)?`<span class="hname" title="${esc(h.name)}">${esc(holLabel(h))}</span>`:""}${tk&&n>1?`<span class="tk">☐ ${tk} εκκρεμ.</span>`:""}</button></div>`;
  }
  html+=`<div class="adl"><span>Ολοήμ.</span>${adOpen&&maxAll>AD_MAX?`<button class="adless" data-admore="0">Λιγότερα</button>`:""}</div>`;
  for(const k of days){
    const all=allBy[k],cut=!adOpen&&all.length>AD_MAX;
    html+=`<div class="ad${greenK(k)?" green":""}" data-drop="${k}" data-allday="${k}">${(cut?all.slice(0,AD_MAX-1):all).map(e=>chip(e)).join("")}${cut?`<button class="admore" data-admore="1">${"+{} ακόμη".replace("{}",all.length-AD_MAX+1)}</button>`:""}</div>`;
  }
  html+=`<div class="gut" style="height:${H}px">`;
  for(let h=minH+1;h<maxH;h++)html+=`<span style="top:${(h-minH)*hh}px">${pad(h)}:00</span>`;
  html+=`</div>`;
  for(const k of days){
    const items=(E[k]||[]).filter(isTimed).map(ev=>{const s=toMin(ev.start);let en=ev.end?toMin(ev.end):s+DUR;if(en<=s)en=s+DUR;return{ev,s,e:en}});
    layoutDay(items);
    html+=`<div class="tcol${greenK(k)?" green":""}${k===todayK()?" today":""}${k<T?" past":""}" data-col="${k}" data-drop="${k}" style="height:${H}px">`;
    for(const it of items){
      const e=it.ev,top=(it.s-minH*60)*PXM,ht=Math.max((it.e-it.s)*PXM,20),w=100/it.cols;
      const sub=[e.end?`${e.start}–${e.end}`:e.start,e.location||e.address||""].filter(Boolean).join(" · ");
      const cal=catOf(e),tip=[dT(e),sub,cal?cal.name:""].filter(Boolean).join("\n");
      html+=`<button class="tev${(it.e-it.s)>90?" tall":""}${w<34?" narrow":""}" data-tip="${esc(tip)}" style="--c:${esc(colorOf(e))};top:${top}px;height:${ht}px;left:calc(${it.col*w}% + 2px);width:calc(${w}% - 4px)" data-ev="${esc(e.id)}" data-occ="${e.occ}" data-day="${k}" data-drag="time" aria-label="${esc(e.title+" "+sub)}"><b><span class="tst">${e.start}</span>${iconOf(e)}${mk(e)}${esc(dT(e))}</b>${ht>30&&(e.location||e.address)?`<small>${esc(e.location||e.address)}</small>`:""}</button>`;
    }
    if(n===1){const srt=items.slice().sort((a,b)=>a.s-b.s);let le=null;for(const it of srt){if(le!=null&&it.s-le>=45){const mid=((le+it.s)/2-minH*60)*PXM;html+=`<div class="tgap" style="top:${mid}px">ελεύθερο ${fmtDur(it.s-le)}</div>`}le=Math.max(le??0,it.e)}}
    if(k===T)html+=`<div class="nowline" id="nowline"></div>`;
    html+=`</div>`;
  }
  html+=`</div></div></div>`;
  return html;
}
function placeNowLine(){
  const l=$("nowline");if(!l)return;const n=nowDate(),m=n.getHours()*60+n.getMinutes();
  if(m<tlRange.start*60||m>tlRange.end*60){l.hidden=true;return}l.hidden=false;l.style.top=`${(m-tlRange.start*60)*PXM}px`;
}
setInterval(placeNowLine,60000);
function renderWeek(){
  const s=mondayOf(cur),days=[...Array(7)].map((_,i)=>addDays(s,i));
  V.innerHTML=timeline(days);placeNowLine();tlAfter(days);
}
function renderDay(){
  const k=cur,tl=timeline([k]),ts=tasksFor(k),nt=(notes[k]&&notes[k].text)||"",h=holOf(k);
  V.innerHTML=`<div class="daygrid"><div>${h?`<div class="holi" style="margin-top:12px"><b>${esc(h.name)}</b>${h.note?" · "+esc(h.note):""}</div>`:""}${tl}</div>
  <aside>
    <section class="panel"><h3>Εκκρεμότητες</h3>
      <ul class="tasks" id="taskList">${ts.map(taskItem).join("")||'<li style="display:block;color:var(--muted);padding:4px 0">Καμία εκκρεμότητα για αυτή τη μέρα.</li>'}</ul>
      <form class="taskadd" id="taskAdd"><input id="taskNew" placeholder="Νέα εκκρεμότητα" maxlength="200" aria-label="Νέα εκκρεμότητα"><button class="btn primary" type="submit">Προσθήκη</button></form>
      <p class="kbd" style="margin:8px 0 0">Ό,τι δεν τσεκάρεις μεταφέρεται αυτόματα στη σημερινή μέρα.</p>
    </section>
    <section class="panel notes"><h3>Σημειώσεις ημέρας</h3><textarea id="dayNote" aria-label="Σημειώσεις ημέρας" placeholder="Γράψε ό,τι θέλεις για αυτή τη μέρα…">${esc(nt)}</textarea><small id="noteState">Αποθηκεύεται αυτόματα</small></section>
    <section class="panel">${miniCal(k)}</section>
  </aside></div>`;
  placeNowLine();tlAfter([k]);
  $("taskAdd").onsubmit=e=>{e.preventDefault();const t=$("taskNew").value.trim();if(!t)return;saveTask(newId("t"),{title:t,date:k,done:false,doneDate:"",created:Date.now()});$("taskNew").value="";setTimeout(()=>$("taskNew")&&$("taskNew").focus(),30)};
  let nT;$("dayNote").oninput=e=>{$("noteState").textContent="Αποθήκευση…";clearTimeout(nT);const v=e.target.value;nT=setTimeout(()=>{
    if(v.trim())put("notes",k,{text:v,updated:Date.now()},notes);else if(notes[k])del("notes",k,notes);$("noteState")&&($("noteState").textContent="Αποθηκεύτηκε")},700)};
}
function taskItem(t){
  const carried=!t.done&&t.date<todayK();
  return `<li class="${t.done?"done":""}" data-task="${esc(t.id)}"><button class="ck" data-tck aria-label="${t.done?"Ξανά σε εκκρεμότητα":"Ολοκληρώθηκε"}"><span>${t.done?"✓":""}</span></button><span class="tt" data-tedit title="Πάτα για αλλαγή">${esc(t.title)}${carried?`<small>από ${esc(fmtShort(t.date))}</small>`:""}</span><button class="x" data-tdel aria-label="Διαγραφή">×</button></li>`;
}
function miniCal(k){
  const d=parse(k),y=d.getFullYear(),m=d.getMonth(),T=todayK();
  return `<div class="minihead"><button class="btn icon" data-mini="${m===0?key(y-1,11,1):key(y,m-1,1)}" aria-label="Προηγούμενος μήνας">‹</button><span>${MONTHS[m]} ${y}</span><button class="btn icon" data-mini="${m+1>11?key(y+1,0,1):key(y,m+1,1)}" aria-label="Επόμενος μήνας">›</button></div><div class="minical">${DOW.map(x=>`<span class="dow">${x}</span>`).join("")}${cellsFor(y,m).map(c=>`<button data-goday="${c}" class="${[c===k?"sel":"",c===T?"today":"",greenK(c)?"green":"",+c.slice(5,7)-1!==m?"out":""].join(" ")}">${+c.slice(8)}</button>`).join("")}</div>`;
}
const taskClick=e=>{
  const li=e.target.closest("[data-task]");if(!li)return;e.stopPropagation();
  const id=li.dataset.task,t=tasks[id];if(!t)return;
  if(e.target.closest("[data-tck]")){const d=!t.done;saveTask(id,{...t,done:d,doneDate:d?todayK():""});return}
  if(e.target.closest("[data-topen]")){openTask(id);return}
  if(e.target.closest("[data-tdel]")){const bak={...t};removeTask(id);toast("Η εκκρεμότητα διαγράφηκε",()=>saveTask(id,bak));return}
  if(e.target.closest("[data-tedit]")){
    const sp=e.target.closest("[data-tedit]");if(sp.querySelector("input"))return;
    sp.innerHTML=`<input value="${esc(t.title)}" maxlength="200" aria-label="Αλλαγή εκκρεμότητας">`;const inp=sp.querySelector("input");inp.focus();inp.select();
    const done=save=>{const v=inp.value.trim();if(save&&v&&v!==t.title)saveTask(id,{...t,title:v});else render()};
    inp.onkeydown=ev=>{if(ev.key==="Enter")done(true);if(ev.key==="Escape")done(false)};inp.onblur=()=>done(true);
  }
};
V.addEventListener("click",taskClick,true);

function renderAgenda(){
  const T=todayK(),to=addDays(T,agendaDays),E=byDate(T,to);
  const strip=[...Array(14)].map((_,i)=>addDays(T,i));
  let html=`<div class="agstrip" role="group" aria-label="Επόμενες 14 μέρες">${strip.map(k=>{const d=parse(k),n=(E[k]||[]).length;return `<button data-agjump="${k}" class="${k===T?"today":""}${greenK(k)?" green":""}"><span class="w">${DOW[(d.getDay()+6)%7]}</span><span class="n">${d.getDate()}</span><span class="dt">${(E[k]||[]).slice(0,3).map(e=>`<i style="--c:${esc(colorOf(e))}"></i>`).join("")}</span></button>`}).join("")}</div><section class="agflow">`;
  let i=0;
  while(i<=agendaDays){
    const k=addDays(T,i),h=holOf(k),evs=(E[k]||[]).slice().sort((a,b)=>(b.sp-a.sp)||(a.start||"").localeCompare(b.start||"")),ts=i===0?tasksFor(k).filter(t=>!t.done):[];
    if(!evs.length&&!h&&!ts.length&&i>0){let j=i;while(j+1<=agendaDays){const k2=addDays(T,j+1);if((E[k2]||[]).length||holOf(k2))break;j++}
      const a=parse(k),b=parse(addDays(T,j));html+=`<div class="agfree" data-agk="${k}" data-agto="${addDays(T,j)}">${j>i?`Ελεύθερες μέρες · ${a.getDate()} ${MONTHS_SH[a.getMonth()]} – ${b.getDate()} ${MONTHS_SH[b.getMonth()]}`:`Ελεύθερη μέρα · ${DOW_LONG[a.getDay()]} ${a.getDate()} ${MONTHS_SH[a.getMonth()]}`}</div>`;i=j+1;continue}
    const d=parse(k),rel=k===T?"Σήμερα":k===addDays(T,1)?"Αύριο":DOW_LONG[d.getDay()];
    html+=`<article class="agday${k===T?" today":""}" data-agk="${k}"><header data-goday="${k}"><span class="big">${d.getDate()}</span><span class="lab"><b>${rel}</b><small>${MONTHS_GEN[d.getMonth()]}${k!==T&&k!==addDays(T,1)?"":" · "+DOW_LONG[d.getDay()]}</small></span>${wxIcon(k,22)}</header>`;
    if(h)html+=`<div class="dp-hol">${esc(h.name)}</div>`;
    let lastEnd=null;
    for(const e of evs){const c=catOf(e);
      if(e.start&&!e.sp){const s0=toMin(e.start);if(lastEnd!=null&&s0-lastEnd>=30)html+=`<div class="dp-gap"><span>ελεύθερο ${fmtDur(s0-lastEnd)}</span></div>`;lastEnd=Math.max(lastEnd??0,e.end?toMin(e.end):s0+DUR)}
      const tm=e.sp?`<b>${e.i+1}/${e.sp+1}</b><small>μέρες</small>`:e.start?`<b>${e.start}</b><small>${e.end||""}</small>`:`<b class="ad1">Ολοήμ.</b>`;
      html+=`<button class="dp-ev" data-ev="${esc(e.id)}" data-occ="${e.occ}" style="--c:${esc(colorOf(e))}"><span class="tm">${tm}</span><span class="bub">${svgI(e.icon||catIcon(c),16)}</span><span class="tx"><b>${mk(e)}${esc(dT(e))}</b><small>${esc([c&&c.name,e.location||e.address].filter(Boolean).join(" · "))}</small></span></button>`}
    if(ts.length)html+=`<button class="agtasks" data-goday="${k}">☐ ${ts.length} εκκρεμότητ${ts.length>1?"ες":"α"}: ${esc(ts.slice(0,3).map(t=>t.title).join(", "))}${ts.length>3?"…":""}</button>`;
    if(!evs.length&&!h&&!ts.length)html+=`<p class="dp-empty">Τίποτα προγραμματισμένο.</p>`;
    html+=`</article>`;i++;
  }
  html+=`</section><div class="actions" style="justify-content:center;margin-top:12px"><button class="btn" id="moreAg">Δείξε περισσότερες μέρες</button></div>`;
  V.innerHTML=html;$("moreAg").onclick=()=>{agendaDays+=60;render()};
}

/* ---------- Search ---------- */
$("searchBtn").onclick=()=>{const sb=$("searchbar");sb.hidden=!sb.hidden;$("searchBtn").setAttribute("aria-expanded",!sb.hidden);if(!sb.hidden)$("q").focus();else{$("q").value="";$("results").hidden=true}};
$("q").oninput=()=>{
  const q=$("q").value.trim().toLocaleLowerCase("el").normalize("NFD").replace(/[\u0300-\u036f]/g,"");const R=$("results");
  if(q.length<2){R.hidden=true;return}
  const norm=s=>String(s||"").toLocaleLowerCase("el").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const T=todayK(),hits=[];
  for(const[id,ev]of Object.entries(events)){
    const c=catOf(ev),hay=norm([ev.title,ev.note,ev.location,ev.address,ev.url,c&&c.name].join(" "));
    if(!hay.includes(q))continue;
    let when=ev.date;if(isSeries(ev)){const nx=occurrences(ev,T,addDays(T,800))[0];when=nx||ev.date}
    hits.push({id,ev,when});
  }
  for(const[id,t]of Object.entries(tasks))if(norm(t.title).includes(q))hits.push({task:true,done:!!t.done,id,ev:{title:t.title},when:t.done?(t.doneDate||T):((t.due||t.date)&&(t.due||t.date)>T?(t.due||t.date):T)});
  for(const[k,n]of Object.entries(notes))if(norm(n.text).includes(q))hits.push({note:true,id:k,ev:{title:n.text.slice(0,80)},when:k});
  hits.sort((a,b)=>Math.abs(diffDays(a.when,T))-Math.abs(diffDays(b.when,T)));
  R.hidden=false;
  R.innerHTML=hits.length?hits.slice(0,60).map(h=>`<button data-goday="${h.when}" ${h.task||h.note?"":`data-sev="${esc(h.id)}"`}><span>${esc(toEU(h.when))}<small>${esc(DOW_LONG[parse(h.when).getDay()])}</small></span><span>${h.task?(h.done?"✓ ":"☐ "):h.note?"✎ ":""}${esc(h.ev.title)}${isSeries(h.ev)?'<span class="rep">↻</span>':""}<small>${esc(h.task?(h.done?"Ολοκληρωμένη εργασία":"Εκκρεμότητα"):h.note?"Σημείωση ημέρας":[(catOf(h.ev)||{}).name,h.ev.start,h.ev.location].filter(Boolean).join(" · "))}</small></span></button>`).join(""):`<p class="empty">Δεν βρέθηκε τίποτα για «${esc($("q").value)}».</p>`;
};
$("results").addEventListener("click",e=>{const b=e.target.closest("[data-goday]");if(!b)return;e.stopPropagation();cur=b.dataset.goday;view="day";$("searchBtn").click();render();scrollTo(0,0)});

/* ---------- Dialog helpers ---------- */
const M=$("modal");const close=()=>{M.innerHTML=""};
function dlg(title,sub,body,cls=""){M.innerHTML=`<div class="scrim" data-scrim><div class="dlg${cls?" "+cls:""}" role="dialog" aria-modal="true" aria-labelledby="dlgT"><h2 id="dlgT">${title}</h2>${sub?`<p class="sub" id="dlgS">${sub}</p>`:""}${body}</div></div>`}
function holiBox(k){const h=holOf(k);return h?`<div class="holi"><b>${esc(h.name)}</b>${h.note?"<br>"+esc(h.note):""}</div>`:""}
const CAL_ICON='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
function dateField(id,label,value){
  return `<div class="fgrp"><span class="fieldlbl" id="${id}_l">${label}</span><div class="dfield"><input id="${id}" type="text" autocomplete="off" placeholder="ηη/μμ/εεεε" maxlength="10" value="${toEU(value)}" aria-labelledby="${id}_l"><button type="button" class="btn icon" data-pick="${id}" aria-label="Επιλογή από ημερολόγιο">${CAL_ICON}</button><input type="date" class="native" id="${id}_n" tabindex="-1" aria-hidden="true" value="${value||""}"></div></div>`;
}
function wireDate(id,onChange){
  const t=$(id),n=$(id+"_n");
  t.addEventListener("input",()=>{const k=fromEU(t.value);if(k){n.value=k;onChange&&onChange(k)}});
  t.addEventListener("blur",()=>{const k=fromEU(t.value);if(k)t.value=toEU(k)});
  n.addEventListener("change",()=>{if(n.value){t.value=toEU(n.value);onChange&&onChange(n.value)}});
  const pk=t.parentNode.querySelector("[data-pick]");pk.onclick=()=>{try{n.showPicker()}catch(e){const pe=n.style.pointerEvents;n.style.pointerEvents="auto";n.focus();n.click();n.style.pointerEvents=pe}};
  if(matchMedia("(pointer:coarse)").matches&&!n.classList.contains("wdover")&&!t.closest(".whidden")){const w=document.createElement("span");w.className="wdwrap";pk.parentNode.insertBefore(w,pk);w.appendChild(pk);n.classList.add("wdover");n.removeAttribute("tabindex");n.removeAttribute("aria-hidden");w.appendChild(n)}
}
const readDate=id=>{const v=$(id).value.trim();if(!v)return "";return fromEU(v)};
function timeField(id,label,value){
  const [h,m]=(value||"").split(":");
  const mins=[...Array(12)].map((_,i)=>pad(i*5));if(m&&!mins.includes(m)){mins.push(m);mins.sort()}
  return `<div class="fgrp"><span class="fieldlbl">${label}</span><div class="tfield"><select id="${id}_h" aria-label="${label}: ώρα"><option value="">--</option>${[...Array(24)].map((_,i)=>`<option ${pad(i)===h?"selected":""}>${pad(i)}</option>`).join("")}</select><span>:</span><select id="${id}_m" aria-label="${label}: λεπτά"><option value="">--</option>${mins.map(x=>`<option ${x===m?"selected":""}>${x}</option>`).join("")}</select></div></div>`;
}
const readTime=id=>{const h=$(id+"_h").value,m=$(id+"_m").value;return h?`${h}:${m||"00"}`:""};
const setTime=(id,v)=>{const[h,m]=(v||"").split(":");$(id+"_h").value=h||"";const ms=$(id+"_m");if(m&&![...ms.options].some(o=>o.value===m))ms.add(new Option(m,m));ms.value=m||""};
function catPicker(sel){
  return `<div class="cats">${[...cats.filter(c=>!SPECIAL.has(c.id)||sel===c.id),{id:"",name:"Χωρίς",color:NOCAT}].map(c=>`<input type="radio" name="cat" id="cat_${esc(c.id||"none")}" value="${esc(c.id)}" ${c.id===(sel||"")?"checked":""}><label for="cat_${esc(c.id||"none")}" style="--c:${esc(c.color)}"><i></i>${esc(c.name)}</label>`).join("")}</div>`;
}
function colorPicker(hex){
  const isCustom=hex&&!PALETTE.includes(hex);
  return `<div class="colors"><input type="radio" name="hex" id="hx_none" value="" ${!hex?"checked":""}><label for="hx_none" class="none" title="Χρώμα ημερολογίου" aria-label="Χρώμα ημερολογίου"></label><span class="kbd">Χρώμα ημερολογίου</span><input type="radio" name="hex" id="hx_c" value="custom" ${isCustom?"checked":""}><label for="hx_c" style="--c:${isCustom?esc(hex):"#ffffff"};border:1px dashed var(--muted)" title="Δικό μου χρώμα" aria-label="Δικό μου χρώμα"></label><input type="color" class="custom" id="hxCustom" value="${isCustom?esc(hex):"#3366cc"}" aria-label="Διάλεξε δικό σου χρώμα"><span class="kbd">Δικό μου</span></div>
  <div class="colors grid">${PALETTE.map((c,i)=>`<input type="radio" name="hex" id="hx${i}" value="${c}" ${c===hex?"checked":""}><label for="hx${i}" style="--c:${c}" title="${colorName(i)}" aria-label="${colorName(i)}"></label>`).join("")}</div>`;
}
const repeatOptions=(sel,k)=>REPEATS.map(r=>`<option value="${r}" ${r===(sel||"none")?"selected":""}>${esc(repeatLabel(r,k))}</option>`).join("");
const alertOptions=(sel)=>ALERTS.map(([v,l])=>`<option value="${v}" ${v===(sel??-1)?"selected":""}>${l}</option>`).join("")+`<option value="-2" ${sel===-2?"selected":""}>Δική μου μέρα και ώρα…</option>`;
const ALLDAY_H=14; // all-day events and tasks: reminders count from 14:00
function alertAt(e,n,k){ // ms of reminder n (1|2) for an item on day k, or null
  const a=e["alert"+n];if(a==null||a===-1||a<-2||!k)return null;const b=parse(k);
  if(a===-2){const t=(e["a"+n+"t"]||"14:00").split(":");b.setDate(b.getDate()-(+e["a"+n+"d"]||0));b.setHours(+t[0]||0,+t[1]||0,0,0);return b.getTime()}
  if(e.start){const[h,m]=e.start.split(":");b.setHours(+h,+m,0,0)}else b.setHours(ALLDAY_H,0,0,0);
  return b.getTime()-a*60000;
}
const tEff=t=>({...t,start:t.time||"",...(t.alert1===undefined?{alert1:0}:{})}); // tasks: automatic reminder at the deadline (14:00) unless set otherwise
const alertKey=(e,n)=>{const a=e["alert"+n];return a===-2?`c${+e["a"+n+"d"]||0}_${(e["a"+n+"t"]||"14:00").replace(":","")}`:String(a)};
const hm=(n,v)=>{const[h,m]=v.split(":").map(Number);return `<select id="fA${n}th" aria-label="Ώρα">${[...Array(24)].map((_,i)=>`<option ${i===h?"selected":""}>${pad(i)}</option>`).join("")}</select>:<select id="fA${n}tm" aria-label="Λεπτά">${[...Array(12)].map((_,i)=>`<option ${i*5===m-(m%5)?"selected":""}>${pad(i*5)}</option>`).join("")}</select>`};
function alertBox(ev,forTask){
  const one=n=>{const a=ev["alert"+n]??-1;return `<div><select id="fA${n}" aria-label="${n===1?"Υπενθύμιση":"Δεύτερη υπενθύμιση"}">${alertOptions(a)}</select><div class="alcust" id="fA${n}c" ${a===-2?"":"hidden"}><input type="number" id="fA${n}d" min="0" max="60" value="${+ev["a"+n+"d"]||0}" aria-label="Μέρες πριν"> μέρες πριν, στις ${hm(n,ev["a"+n+"t"]||"14:00")}</div></div>`};
  return `<div class="alertbox"><span class="fieldlbl"><span class="albell">🔔 </span>Υπενθύμιση <button type="button" class="infob" data-info aria-label="Τι σημαίνει" aria-expanded="false">i</button></span><div class="row2">${one(1)}${one(2)}</div><button type="button" class="infob2" data-info aria-label="Τι σημαίνει" title="Τι σημαίνει">?</button><p class="kbd al-hint" hidden>${forTask?"Από προεπιλογή έρχεται ειδοποίηση την ημέρα της προθεσμίας, στις 14:00. Χωρίς προθεσμία, μετράει από το τέλος του χρονικού πλαισίου («Κάποια στιγμή»: καμία). Διάλεξε «Καμία» για να μην έρχεται.":"Στα ολοήμερα, «Τη στιγμή του event» σημαίνει 14:00 της ημέρας. Με «Δική μου» διαλέγεις εσύ μέρα και ώρα."}</p></div>`;
}
function iconField(cur){return `<div class="icfield"><span class="fieldlbl"><span class="lfull">Επιλογή εικονιδίου</span><span class="lshort">Εικονίδιο</span></span><button type="button" class="cicon" id="fIcBtn" aria-expanded="false" title="Διάλεξε σηματάκι">${svgI(cur,18)||'<span class="icdef"></span>'}</button><span class="kbd" id="fIcLbl">${cur&&ICONS[cur]?esc(ICONS[cur][0]):""}</span><input type="hidden" id="fIcon" value="${esc(cur||"")}"><div id="fIcBox" class="palbox" hidden>${iconGrid(cur,"data-fic")}<button type="button" class="btn" data-fic="" style="margin-top:6px">↺ Ίδιο με το ημερολόγιο</button></div></div>`}
function wireIcon(){const b=$("fIcBtn");if(!b)return;b.onclick=()=>{const x=$("fIcBox");x.hidden=!x.hidden;b.setAttribute("aria-expanded",!x.hidden)};
  $("fIcBox").onclick=e=>{const t=e.target.closest("[data-fic]");if(!t)return;const k=t.dataset.fic;$("fIcon").value=k;b.innerHTML=svgI(k,18)||'<span class="icdef"></span>';icDef();$("fIcLbl").textContent=k?ICONS[k][0]:"";$("fIcBox").querySelectorAll(".icb").forEach(x=>x.classList.toggle("on",x.dataset.fic===k));$("fIcBox").hidden=true}}
function wireAlerts(){const a1=$("fA1"),a2=$("fA2");if(!a1||!a2)return;const o2=a2.querySelector('option[value="-1"]');if(o2)o2.textContent="+ Δεύτερη";
  const vis=()=>{const w=a2.parentNode;w.hidden=a1.value==="-1"&&a2.value==="-1";w.classList.toggle("a2none",a2.value==="-1")};
  for(const n of[1,2]){const sel=$("fA"+n);sel.addEventListener("change",()=>{$("fA"+n+"c").hidden=sel.value!=="-2";vis()})}vis()}
const readAlerts=()=>({alert1:+$("fA1").value,a1d:Math.max(0,Math.min(60,+$("fA1d").value||0)),a1t:$("fA1th").value+":"+$("fA1tm").value,alert2:+$("fA2").value,a2d:Math.max(0,Math.min(60,+$("fA2d").value||0)),a2t:$("fA2th").value+":"+$("fA2tm").value});
const mapLinks=(addr,lat,lon)=>{
  if(!addr&&lat==null)return "";const q=encodeURIComponent(addr||`${lat},${lon}`);
  const ll=lat!=null?`&ll=${lat},${lon}`:"";
  return `<span class="maplinks"><a href="https://maps.apple.com/?q=${q}${ll}" target="_blank" rel="noopener">Άνοιγμα σε Apple Χάρτες</a><a href="https://www.google.com/maps/search/?api=1&query=${lat!=null?`${lat},${lon}`:q}" target="_blank" rel="noopener">Google Maps</a></span>`;
};
const safeUrl=u=>{try{const x=new URL(/^https?:\/\//i.test(u)?u:"https://"+u);return /^https?:$/.test(x.protocol)?x.href:""}catch(e){return ""}};

/* ---------- v14.0: icon search ---------- */
const IC_KW={car:"αμάξι αμαξι αυτοκινητο συνεργειο σερβις service κτεο οδηγηση βενζινη",wrench:"συνεργειο σερβις service μαστορας τεχνικος επισκευη κτεο",home:"σπιτι οικια",cart:"ψωνια σουπερ μαρκετ",plane:"ταξιδι αδεια διακοπες πτηση",steth:"ιατρειο γιατρος",money:"λεφτα πληρωμη λογαριασμος",card:"πληρωμη τραπεζα",tooth:"οδοντιατρος δοντι",glasses:"οπτικος γυαλια",dog:"σκυλος κτηνιατρος",cat:"γατα κτηνιατρος",paw:"κατοικιδιο κτηνιατρος",baby:"μωρο παιδι",cake:"γενεθλια τουρτα",gift:"δωρο γενεθλια",phone:"τηλεφωνο κληση",mail:"email γραμμα",hospital:"νοσοκομειο",doc:"εγγραφο χαρτι",bank:"τραπεζα",receipt:"αποδειξη τιμολογιο εφορια",building:"υπηρεσια δημοσιο",shield:"ασφαλεια ασφαλιστηριο",scissor:"κομμωτηριο κουρεμα",shirt:"ρουχα καθαριστηριο",broom:"καθαρισμα",food:"φαγητο εστιατοριο",cup:"καφες",run:"τρεξιμο γυμναστικη",yoga:"γιογκα γυμναστικη",bike:"ποδηλατο",swim:"κολυμβηση πισινα"};
const icNorm=t=>(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ς/g,"σ");
const icKw=k=>icNorm((ICONS[k]?ICONS[k][0]:"")+" "+(IC_KW[k]||"")+" "+k);
document.addEventListener("input",e=>{const q=e.target.closest&&e.target.closest("[data-icsearch]");if(!q)return;const box=q.parentNode,v=icNorm(q.value.trim());
  box.querySelectorAll(".icb").forEach(b=>{b.hidden=!!v&&!(b.dataset.kw||"").includes(v)});
  box.querySelectorAll(".icg").forEach(g=>{g.hidden=!!v&&!g.querySelector(".icb:not([hidden])")})});
/* ---------- v14.8: type the time or pick it ---------- */
function parseTime(t){t=(t||"").trim();if(!t)return "";let h,m;let x=t.match(/^(\d{1,2})\s*[:.,\s]\s*(\d{1,2})$/);
  if(x){h=+x[1];m=+x[2]}else if(/^\d{3,4}$/.test(t)){h=+t.slice(0,-2);m=+t.slice(-2)}else if(/^\d{1,2}$/.test(t)){h=+t;m=0}else return null;
  return h<24&&m<60?`${pad(h)}:${pad(m)}`:null}
function wireTimeInputs(root,after){
  root.querySelectorAll("input.wtime").forEach(inp=>{const id=inp.dataset.tfor,row=inp.closest(".lrow")||inp.parentNode;row.style.position="relative";
    const pop=document.createElement("div");pop.className="tpop tpg";pop.hidden=true;pop.dataset.for=id;row.appendChild(pop);
    const commit=v=>{setTime(id,v);$(id+"_h").dispatchEvent(new Event("change"));after&&after()};
    const draw=()=>{const v=parseTime(inp.value)||readTime(id)||"09:00",[h,m]=v.split(":");
      pop.innerHTML=`<div class="tcolh">${[...Array(24)].map((_,i)=>`<button type="button" tabindex="-1" data-th="${pad(i)}" class="${pad(i)===h?"on":""}">${pad(i)}</button>`).join("")}</div><div class="tcolm">${[...Array(12)].map((_,i)=>`<button type="button" tabindex="-1" data-tm="${pad(i*5)}" class="${pad(i*5)===m?"on":""}">:${pad(i*5)}</button>`).join("")}</div>`;
      const rr=row.getBoundingClientRect(),ir=inp.getBoundingClientRect();pop.style.left=Math.max(0,ir.left-rr.left)+"px";pop.style.top=(ir.bottom-rr.top+4)+"px";
      const oh=pop.querySelector(".tcolh .on");if(oh)oh.scrollIntoView({block:"nearest"})};
    const close=()=>{pop.hidden=true};
    inp.addEventListener("focus",()=>{root.querySelectorAll(".tpop.tpg").forEach(p=>{if(p!==pop)p.hidden=true});draw();pop.hidden=false;setTimeout(()=>inp.select(),0)});
    inp.addEventListener("input",()=>{inp.classList.remove("bad");if(parseTime(inp.value))draw()});
    const fin=()=>{const v=parseTime(inp.value);
      if(v===null){inp.classList.add("bad");inp.title="Γράψε την ώρα σαν 17:15";}else{inp.classList.remove("bad");inp.title="";if(v)commit(v);else{setTime(id,"");after&&after()}inp.value=v}close()};
    inp.addEventListener("blur",e=>{if(e.relatedTarget&&pop.contains(e.relatedTarget))return;fin()});
    inp.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.ctrlKey&&!e.metaKey){e.preventDefault();fin()}if(e.key==="Enter"&&(e.ctrlKey||e.metaKey))fin();if(e.key==="Escape"&&!pop.hidden){e.stopPropagation();close()}});
    pop.addEventListener("mousedown",e=>e.preventDefault());
    pop.onclick=e=>{e.stopPropagation();const hb=e.target.closest("[data-th]"),mb=e.target.closest("[data-tm]");const cur=parseTime(inp.value)||readTime(id)||"09:00";let [h,m]=cur.split(":");
      if(hb)h=hb.dataset.th;if(mb)m=mb.dataset.tm;const v=`${h}:${m}`;inp.value=v;inp.classList.remove("bad");commit(v);
      if(mb){close();inp.blur()}else draw()};
  });
  if(!root.dataset.tpw)root.dataset.tpw=1,root.addEventListener("pointerdown",e=>{if(!e.target.closest(".tpop.tpg")&&!e.target.closest("input.wtime"))root.querySelectorAll(".tpop.tpg").forEach(p=>p.hidden=true)},true);
}
const badTime=root=>[...root.querySelectorAll("input.wtime")].some(i=>!i.closest("[hidden]")&&parseTime(i.value)===null);
/* ---------- v13.9: date and time as one line of text ---------- */
const TRASH='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
function icDef(){const b=$("fIcBtn");if(!b||$("fIcon").value)return;const ci=(M.querySelector('input[name="cat"]:checked')||{}).value||"",c=cats.find(x=>x.id===ci),k=c?catIcon(c):"";b.innerHTML=svgI(k,18)||'<span class="icdef"></span>'}
function wShort(k){const d=parse(k);return `${DOW_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_SH[d.getMonth()]} ${d.getFullYear()}`}
function wLine(){const d=readDate("fDate"),e=readDate("fEndDate");if($("wDate"))$("wDate").textContent=d?wShort(d):"Διάλεξε μέρα";if($("wEndDate"))$("wEndDate").textContent=e?wShort(e):"…";
  for(const [b,id] of [["wStart","fStart"],["wEnd","fEnd"]]){const x=$(b);if(x&&document.activeElement!==x){x.value=readTime(id);x.classList.remove("bad")}}}
function pickDate(id){const n=$(id+"_n");try{n.showPicker()}catch(e){const pe=n.style.pointerEvents;n.style.pointerEvents="auto";n.focus();n.click();n.style.pointerEvents=pe}}
function wireWhen(){
  if(matchMedia("(pointer:coarse)").matches){for(const [b,id] of [["wDate","fDate"],["wEndDate","fEndDate"]]){const btn=$(b),n=$(id+"_n");if(!btn||!n)continue;const w=document.createElement("span");w.className="wdwrap";btn.parentNode.insertBefore(w,btn);w.appendChild(btn);n.classList.add("wdover");n.removeAttribute("tabindex");n.removeAttribute("aria-hidden");n.setAttribute("aria-label",btn.id==="wDate"?"Ημερομηνία":"Έως");w.appendChild(n)}}
  $("wDate").onclick=()=>pickDate("fDate");$("wEndDate").onclick=()=>pickDate("fEndDate");
  $("fEndDate_n").addEventListener("change",wLine);
  $("wMulti").onclick=()=>{$("wEndWrap").hidden=false;$("wMulti").hidden=true;const d=readDate("fDate");if(d&&!readDate("fEndDate")){$("fEndDate").value=toEU(addDays(d,1));$("fEndDate_n").value=addDays(d,1)}wLine();pickDate("fEndDate")};
  $("wEndX").onclick=()=>{$("fEndDate").value="";$("fEndDate_n").value="";$("wEndWrap").hidden=true;$("wMulti").hidden=false;wLine()};
  wireTimeInputs(M,wLine);
  $("wDur").onclick=e=>{const b=e.target.closest("[data-dur]");if(!b)return;const s0=readTime("fStart")||"09:00";if(!readTime("fStart"))setTime("fStart",s0);setTime("fEnd",fromMin(Math.min(toMin(s0)+(+b.dataset.dur),1435)));wLine()};
  M.querySelectorAll("[data-info]").forEach(b=>b.onclick=()=>{const p=b.closest(".alertbox").querySelector(".al-hint");p.hidden=!p.hidden;b.setAttribute("aria-expanded",!p.hidden)});
  wLine();icDef();
}
function wireHex(){const b=$("fHexBtn");if(!b)return;const box=$("fHexBox");
  const upd=()=>{const v=(M.querySelector('input[name="hex"]:checked')||{}).value||"",ci=(M.querySelector('input[name="cat"]:checked')||{}).value||"",c=cats.find(x=>x.id===ci),cc=c?c.color:NOCAT,col=v==="custom"?$("hxCustom").value:(v||cc);
    $("fHexSw").style.background=col;$("fHexLbl").textContent=v?"Δικό του χρώμα":""};
  b.onclick=()=>{box.hidden=!box.hidden;b.setAttribute("aria-expanded",!box.hidden)};
  box.addEventListener("change",upd);box.addEventListener("input",upd);M.querySelector(".evcats").addEventListener("change",upd);upd()}
/* ---------- Event editor ---------- */
const defCat=()=>(cats.find(c=>(c.name||"").trim().toLowerCase()==="άλλο")||{}).id||"";
function openEdit(id,occ,preset){
  if(id&&String(id).startsWith("task:"))return openTask(String(id).slice(5));
  const src=id?events[id]:null;
  const bDate=occ||(view==="year"?todayK():cur),nowM=new Date().getHours()*60+new Date().getMinutes(),bStart=bDate===todayK()&&nowM<23*60?fromMin(Math.ceil((nowM+1)/60)*60):"09:00";
  const base=preset||{title:"",date:bDate,endDate:"",start:bStart,end:fromMin(Math.min(1439,toMin(bStart)+DUR)),note:"",location:"",address:"",lat:null,lon:null,url:"",alert1:-1,alert2:-1,cat:defCat(),hex:"",repeat:"none",until:""};
  const ev=src||base;
  const series=isSeries(src), shownDate=series&&occ?occ:ev.date, sp=spanOf(ev), shownEnd=sp?addDays(shownDate,sp):"";
  const hex=ev.hex||(typeof ev.color==="number"&&!ev.cat?LEGACY[ev.color]:"");
  const extraOpen=!!(ev.address||ev.url||ev.hex||hex||sp);
  const cc0=cats.find(c=>c.id===ev.cat),col0=hex||(cc0?cc0.color:NOCAT);
  dlg(`<span id="dlgTT">${ev.title?esc(ev.title):"Νέο event"}</span>`,"",`${holiBox(shownDate)}
    <form id="f" novalidate class="evf">
      <div class="evtop" id="evTop" style="--c:${esc(col0)}"><input id="fTitle" class="evtitle" required maxlength="120" value="${esc(ev.title)}" placeholder="Νέο event" aria-label="Τίτλος" autocomplete="off">
      ${id?`<div class="evflags"><button type="button" class="flag fdone ${isDone({...ev,occ})?"on":""}" id="fDone" title="${isSeries(ev)?"Μόνο για αυτή τη φορά":"Ολοκληρώθηκε"}">✓ <span>Ολοκληρώθηκε</span></button><button type="button" class="flag fimp ${isImp({...ev,occ})?"on":""}" id="fImp">❗ ${ev.imp&&isSeries(ev)?"Σημαντικό (σειρά)":"Σημαντικό"}</button></div>`:`<div class="evflags"><button type="button" class="flag fimp ${ev.imp?"on":""}" id="fImpNew" aria-pressed="${!!ev.imp}">❗ Σημαντικό</button></div>`}</div>
      <div class="evcard evwhen" id="evWhen">
        <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></span><span class="lname">Ημερομηνία</span><div class="lgrow wline"><span><button type="button" class="wpart wdate" id="wDate"></button><span id="wEndWrap" ${shownEnd?"":"hidden"}><span class="wsep">έως</span><button type="button" class="wpart wdate" id="wEndDate"></button><button type="button" class="wx" id="wEndX" aria-label="Μία μέρα" title="Μία μέρα">×</button></span></span></div><button type="button" class="wlink" id="wMulti" ${shownEnd?"hidden":""} title="Για ένα event που κρατάει συνεχόμενες μέρες, π.χ. συνέδριο ή άδεια">Λήγει άλλη μέρα</button></div>
        <div class="lrow" id="wTimes" ${ev.start?"":"hidden"}><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><span class="lname">Ώρα</span><div class="lgrow wline"><span><input class="wpart wtime" id="wStart" data-tfor="fStart" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="--:--" aria-label="Ώρα έναρξης"><span class="wsep">–</span><input class="wpart wtime" id="wEnd" data-tfor="fEnd" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="--:--" aria-label="Ώρα λήξης"></span></div><span class="wdur" id="wDur"><button type="button" data-dur="30">30′</button><button type="button" data-dur="60">1 ώρα</button><button type="button" data-dur="120">2 ώρες</button></span></div>
        <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></span><label class="lname" for="fAllDay">Ολοήμερο</label><div class="lgrow"></div><input type="checkbox" class="swt" id="fAllDay" ${ev.start?"":"checked"}></div>
        <div class="whidden" aria-hidden="true">${dateField("fDate","Ημερομηνία",shownDate)}${dateField("fEndDate","Έως",shownEnd)}${timeField("fStart","Έναρξη",ev.start)}${timeField("fEnd","Λήξη",ev.end)}</div>
        
      </div>
      <div class="evlist">
      <div class="evcats">${catPicker(ev.cat)}</div>
      <div class="evcard">
      <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></span><label class="lname" for="fLoc">Τοποθεσία</label><div class="lgrow"><input id="fLoc" class="lline" maxlength="120" value="${esc(ev.location||"")}" placeholder="Πού;" autocomplete="off"></div></div>
      <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg></span><label class="lfill"><span class="lname">Επανάληψη</span><select id="fRep" class="lsel">${repeatOptions(ev.repeat,shownDate)}</select></label><div id="untilWrap" ${series?"":"hidden"}>${dateField("fUntil","Μέχρι (προαιρετικό)",ev.until)}</div></div>
      <div class="custrep" id="custRep" ${ev.repeat==="custom"?"":"hidden"}><span>Κάθε</span><input id="fRint" type="number" min="1" max="99" value="${+ev.rint||1}" aria-label="Κάθε πόσες"><select id="fRunit">${RUNITS.map(([u,l])=>`<option value="${u}" ${u===(ev.runit||"w")?"selected":""}>${l}</option>`).join("")}</select>
        <span class="rdays" id="rDays" ${(ev.runit||"w")==="w"?"":"hidden"}>${[1,2,3,4,5,6,0].map(x=>`<label><input type="checkbox" value="${x}" ${(ev.rdays&&ev.rdays.length?ev.rdays:[parse(shownDate).getDay()]).includes(x)?"checked":""}>${DOW[(x+6)%7]}</label>`).join("")}</span></div>
      <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg></span>${alertBox(ev,false)}</div>
            <div class="lrow lnote"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></span><textarea id="fNote" class="nbox" rows="1" maxlength="4000" placeholder="Σημειώσεις" aria-label="Σημειώσεις">${esc(ev.note||"")}</textarea></div>
      <button type="button" class="lrow lmorebtn" id="evMoreBtn" aria-expanded="false"><span class="lic" aria-hidden="true">⋯</span><span class="lname">Περισσότερα</span><span class="kbd">εικονίδιο, διεύθυνση, link, χρώμα</span></button>
      <div class="evmore${(ev.icon||ev.address||ev.url||ev.hex||hex)?" open":""}" id="evMore">
<div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg></span>${iconField(ev.icon||"")}</div>
      <div class="lrow laddr"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg></span><label class="lname" for="fAddr">Διεύθυνση</label><div class="fgrp addrbox lgrow"><input id="fAddr" class="lline" maxlength="200" autocomplete="off" value="${esc(ev.address||"")}" placeholder="Γράψε και διάλεξε από τη λίστα"><div class="sugg" id="sugg" hidden></div><div id="mapL">${mapLinks(ev.address,ev.lat,ev.lon)}</div></div></div>
      <div class="lrow"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></span><label class="lname" for="fUrl">Link</label><div class="lgrow"><input id="fUrl" class="lline" type="url" inputmode="url" maxlength="500" value="${esc(ev.url||"")}" placeholder="https://…"><div class="urlline" id="urlL">${ev.url&&safeUrl(ev.url)?`<a href="${esc(safeUrl(ev.url))}" target="_blank" rel="noopener">Άνοιγμα συνδέσμου</a>`:""}</div></div></div>
      <div class="lrow lcol"><span class="lic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1.3-1.7-1.3-3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.2 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg></span><span class="lname">Χρώμα</span><button type="button" class="cicon" id="fHexBtn" aria-expanded="false" title="Χρώμα μόνο για αυτό το event"><span class="hexsw" id="fHexSw"></span></button><span class="kbd" id="fHexLbl"></span><div id="fHexBox" class="palbox" hidden>${colorPicker(hex)}</div></div>
      </div>
      </div>
      </div>
      <div id="conf"></div>
      <div class="actions">${id?'<button type="button" class="btn icon ghost-del left" id="del" aria-label="Διαγραφή" title="Διαγραφή">'+TRASH+'</button><button type="button" class="btn quiet" id="dup">Αντίγραφο</button>':""}<button type="button" class="btn" data-close>Άκυρο</button><button type="submit" class="btn primary">Αποθήκευση</button></div>
    </form>`,"evdlg");
  const f=$("f");let lat=ev.lat??null,lon=ev.lon??null;
  if(!id&&!preset)setTimeout(()=>$("fTitle").focus(),40);
  wireDate("fDate",v=>{const r=$("fRep").value;$("fRep").innerHTML=repeatOptions(r,v);wLine()});wireWhen();wireHex();$("evMoreBtn").onclick=()=>{$("evMore").classList.add("open");$("evMoreBtn").hidden=true};
  wireDate("fEndDate");wireDate("fUntil");wireAlerts();wireIcon();
  $("fAllDay").onchange=e=>{$("wTimes").hidden=$("wDur").hidden=e.target.checked;if(!e.target.checked&&!readTime("fStart")){setTime("fStart","09:00");setTime("fEnd",fromMin(9*60+DUR))}wLine()};
  $("fTitle").addEventListener("input",()=>{const t=$("fTitle").value.trim(),h=$("dlgTT");h.textContent=t||"Νέο event";h.parentNode.classList.toggle("soft",!t)});$("dlgTT").parentNode.classList.toggle("soft",!ev.title);
  f.addEventListener("change",e=>{if(e.target.name==="cat"){const c=cats.find(x=>x.id===e.target.value);if(!(f.querySelector('input[name="hex"]:checked')||{}).value)$("evTop").style.setProperty("--c",c?c.color:NOCAT);icDef()}});
  f.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();f.requestSubmit()}});
  const nAuto=()=>{const n=$("fNote");n.style.height="auto";n.style.height=Math.min(320,n.scrollHeight+2)+"px"};$("fNote").addEventListener("input",nAuto);setTimeout(nAuto,0);
  $("fStart_h").addEventListener("change",()=>{if($("fStart_h").value&&!$("fStart_m").value)$("fStart_m").value="00";const s=readTime("fStart"),e=readTime("fEnd");if(s&&(!e||e<=s))setTime("fEnd",fromMin(Math.min(toMin(s)+DUR,1435)))});
  $("fEnd_h").addEventListener("change",()=>{if($("fEnd_h").value&&!$("fEnd_m").value)$("fEnd_m").value="00"});
  $("fRep").onchange=e=>{$("untilWrap").hidden=e.target.value==="none";$("custRep").hidden=e.target.value!=="custom"};
  $("fRunit").onchange=e=>{$("rDays").hidden=e.target.value!=="w"};
  $("hxCustom").oninput=e=>{$("hx_c").checked=true;f.querySelector('label[for="hx_c"]').style.setProperty("--c",e.target.value)};
  $("fUrl").oninput=e=>{const u=safeUrl(e.target.value.trim());$("urlL").innerHTML=e.target.value.trim()&&u?`<a href="${esc(u)}" target="_blank" rel="noopener">Άνοιγμα συνδέσμου</a>`:""};
  // Address lookup (OpenStreetMap / Nominatim). Free service: debounced, at most one request per pause.
  let aT,aCtl;
  $("fAddr").oninput=e=>{
    lat=lon=null;$("mapL").innerHTML=mapLinks(e.target.value.trim(),null,null);
    clearTimeout(aT);const q=e.target.value.trim();if(q.length<4){$("sugg").hidden=true;return}
    aT=setTimeout(async()=>{
      try{aCtl&&aCtl.abort();aCtl=new AbortController();
        const r=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=el&q=${encodeURIComponent(q)}`,{signal:aCtl.signal});
        const js=await r.json();const S=$("sugg");if(!S)return;
        if(!js.length){S.innerHTML=`<button type="button" disabled>Δεν βρέθηκε στον χάρτη. Θα κρατηθεί όπως το έγραψες.</button>`;S.hidden=false;return}
        S.innerHTML=js.map((x,i)=>`<button type="button" data-i="${i}">${esc(x.display_name)}</button>`).join("");S.hidden=false;
        S.onclick=ev2=>{const b=ev2.target.closest("[data-i]");if(!b)return;const x=js[+b.dataset.i];$("fAddr").value=x.display_name;lat=+(+x.lat).toFixed(6);lon=+(+x.lon).toFixed(6);S.hidden=true;$("mapL").innerHTML=mapLinks(x.display_name,lat,lon)};
      }catch(err){}
    },700);
  };
  $("fAddr").addEventListener("blur",()=>setTimeout(()=>{const S=$("sugg");if(S)S.hidden=true},200));
  if($("fDone"))$("fDone").onclick=()=>{const e0=events[id];if(!e0)return;let ne;
    if(isSeries(e0)){const set=new Set(e0.doneOcc||[]);set.has(occ)?set.delete(occ):set.add(occ);ne={...e0,doneOcc:[...set]}}else ne={...e0,done:!e0.done};
    saveEvent(id,ne);close();toast(isDone({...ne,occ})?"Ολοκληρώθηκε ✓":"Ξανά σε εκκρεμότητα")};
  let impP=null; // pending «Σημαντικό» change, saved with Αποθήκευση
  const impBase=()=>({...src,...(impP||{})});
  const drawImp=()=>{const b=$("fImp");if(!b)return;const e1=impBase(),on=isImp({...e1,occ});b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);
    b.textContent="❗ "+(on&&isSeries(e1)?(e1.imp?"Σημαντικό (σειρά)":"Σημαντικό (μόνο αυτή)"):"Σημαντικό")};
  const wireImp=()=>{if($("fImp"))$("fImp").onclick=()=>{const e1=impBase();
    if(!isSeries(e1)){impP={...(impP||{}),imp:!e1.imp,impBy:"user"};return drawImp()}
    if(e1.imp){impP={...(impP||{}),imp:false,impOcc:[]};return drawImp()}
    const set=new Set(e1.impOcc||[]);if(set.has(occ)){set.delete(occ);impP={...(impP||{}),impOcc:[...set]};return drawImp()}
    const b=$("fImp");b.insertAdjacentHTML("afterend",`<span id="fImpCh"><button type="button" class="btn imp" id="fImpOne">Μόνο αυτή τη φορά</button><button type="button" class="btn imp imp-on" id="fImpAll">Όλη η σειρά</button></span>`);b.hidden=true;
    const back=()=>{$("fImpCh").remove();b.hidden=false;drawImp()};
    $("fImpOne").onclick=()=>{set.add(occ);impP={...(impP||{}),impOcc:[...set]};back()};
    $("fImpAll").onclick=()=>{impP={...(impP||{}),imp:true,impBy:"user",impOcc:[]};back()};}};
  wireImp();
  const read=()=>{
    const hv=(f.querySelector('input[name="hex"]:checked')||{}).value||"",rep=$("fRep").value,allDay=$("fAllDay").checked;
    return{title:$("fTitle").value.trim(),date:readDate("fDate"),endDate:readDate("fEndDate"),start:allDay?"":readTime("fStart"),end:allDay?"":readTime("fEnd"),
      note:$("fNote").value.trim(),location:$("fLoc").value.trim(),address:$("fAddr").value.trim(),lat,lon,url:$("fUrl").value.trim(),
      ...readAlerts(),icon:$("fIcon").value,
      cat:(f.querySelector('input[name="cat"]:checked')||{}).value||"",hex:hv==="custom"?$("hxCustom").value:hv,
      repeat:rep,until:rep==="none"?"":readDate("fUntil"),...(rep==="custom"?{rint:Math.max(1,Math.min(99,+$("fRint").value||1)),runit:$("fRunit").value,rdays:$("fRunit").value==="w"?[...M.querySelectorAll("#rDays input:checked")].map(x=>+x.value):[]}:{rint:null,runit:null,rdays:null}),updated:Date.now()};
  };
  const err=t=>{$("conf").innerHTML=`<div class="msg">${esc(t)}</div>`};
  let d0=null;try{d0=read()}catch(e){}
  f.onsubmit=e=>{e.preventDefault();
    const d=read();
    if(!d.title)return err("Γράψε έναν τίτλο.");
    if(badTime(M))return err("Η ώρα δεν είναι σωστή. Γράψε τη σαν 17:15 (ή 1715).");
    if(!d.date)return err("Η ημερομηνία δεν είναι σωστή. Γράψε τη σαν ηη/μμ/εεεε, π.χ. 18/01/2027.");
    if(d.endDate===null)return err("Η ημερομηνία «Έως» δεν είναι σωστή. Γράψε τη σαν ηη/μμ/εεεε ή άφησέ τη κενή.");
    if(d.until===null)return err("Η ημερομηνία «Μέχρι» δεν είναι σωστή. Γράψε τη σαν ηη/μμ/εεεε ή άφησέ τη κενή.");
    if(d.endDate&&d.endDate<d.date)return err("Η ημερομηνία «Έως» είναι πριν την αρχή.");
    if(d.endDate===d.date)d.endDate="";
    if(!$("fAllDay").checked&&!d.start)return err("Διάλεξε ώρα έναρξης ή τσέκαρε «Ολοήμερο».");
    if(d.start&&d.end&&!d.endDate&&d.end<d.start)return err("Η λήξη είναι πριν την έναρξη. Διόρθωσε την ώρα λήξης.");
    if(d.until&&d.until<d.date)return err("Η ημερομηνία «Μέχρι» είναι πριν την αρχή της επανάληψης.");
    if(d.url&&!safeUrl(d.url))return err("Ο σύνδεσμος δεν είναι σωστός.");
    if(d.url)d.url=safeUrl(d.url);
    if(!id){const ft=preset&&preset.fromTask,nd={...d,exdates:[],...($("fImpNew")&&$("fImpNew").classList.contains("on")?{imp:true,impBy:"user"}:{})};const nid=newId("e");saveEvent(nid,nd);close();
      if(ft&&tasks[ft]){const bak={...tasks[ft]};removeTask(ft);toast("Έγινε event και η εργασία έφυγε",()=>{removeEvent(nid);saveTask(ft,bak)})}else toast("Προστέθηκε");return}
    const src2=impBase();
    if(!series){saveEvent(id,{...src2,...d,exdates:[]});close();toast("Αποθηκεύτηκε");return}
    const same=!!d0&&Object.keys(d).every(k=>k==="updated"||JSON.stringify(d[k]??"")===JSON.stringify(d0[k]??""));
    if(same){if(impP)saveEvent(id,src2);close();toast("Αποθηκεύτηκε");return}
    $("conf").innerHTML=`<div class="msg info">Αλλαγή σε: <button type="button" class="btn" id="sOne">Μόνο αυτή τη φορά</button><button type="button" class="btn primary" id="sAll">Όλη τη σειρά</button></div>`;
    $("sOne").onclick=()=>{
      saveEvent(id,{...src2,exdates:[...new Set([...(src.exdates||[]),occ])]});
      saveEvent(newId("e"),{...d,repeat:"none",until:"",exdates:[],...(isImp({...src2,occ})?{imp:true,impBy:"user"}:{})});close();toast("Αποθηκεύτηκε μόνο για αυτή τη φορά");
    };
    $("sAll").onclick=()=>{
      const shift=diffDays(d.date,occ),nd=addDays(src.date,shift);
      saveEvent(id,{...src2,...d,date:nd,endDate:d.endDate?addDays(nd,diffDays(d.endDate,d.date)):"",exdates:(src.exdates||[]).map(x=>addDays(x,shift))});close();toast("Αποθηκεύτηκε σε όλη τη σειρά");
    };
  };
  if(id){
    $("dup").onclick=()=>{const d=read();openEdit(null,null,{...d,title:d.title+" (αντίγραφο)",repeat:"none",until:"",date:d.date||shownDate})};
    $("del").onclick=()=>{
      const bak={...src};
      if(!series){
        $("conf").innerHTML=`<div class="msg">Να διαγραφεί; <button type="button" class="btn danger" id="yes">Διαγραφή</button><button type="button" class="btn" id="no">Όχι</button></div>`;
        $("yes").onclick=()=>{removeEvent(id);close();toast("Διαγράφηκε",()=>saveEvent(id,bak))};$("no").onclick=()=>$("conf").innerHTML="";return;
      }
      $("conf").innerHTML=`<div class="msg">Διαγραφή: <button type="button" class="btn danger" id="dOne">Μόνο αυτή τη φορά</button><button type="button" class="btn danger" id="dNext">Αυτή και τις επόμενες</button><button type="button" class="btn danger" id="dAll">Όλη τη σειρά</button><button type="button" class="btn" id="no">Άκυρο</button></div>`;
      $("dOne").onclick=()=>{saveEvent(id,{...src,exdates:[...new Set([...(src.exdates||[]),occ])]});close();toast("Διαγράφηκε αυτή η φορά",()=>saveEvent(id,bak))};
      $("dNext").onclick=()=>{if(occ<=src.date)removeEvent(id);else saveEvent(id,{...src,until:addDays(occ,-1)});close();toast("Διαγράφηκαν οι επόμενες",()=>saveEvent(id,bak))};
      $("dAll").onclick=()=>{removeEvent(id);close();toast("Διαγράφηκε όλη η σειρά",()=>saveEvent(id,bak))};
      $("no").onclick=()=>$("conf").innerHTML="";
    };
  }
}

/* ---------- Calendars (categories) ---------- */
function openCats(){
  const hiddenDone=[];const spc={imp:impC(),done:(cats.find(c=>c.id==="c-done")||{}).color||"#6cc07a"};let openSp="";let list=UC().map(c=>({...c,icon:catIcon(c),grp:grpOf(c)})),openPal=-1,openIc=-1;
  const draw=()=>{
    $("catList").innerHTML=list.map((c,i)=>`<div class="catrow"><input type="checkbox" data-s="${i}" ${c.show!==false?"checked":""} aria-label="Εμφάνιση ${esc(c.name)}"><button type="button" class="cswatch" data-open="${i}" style="--c:${esc(c.color)}" aria-label="Αλλαγή χρώματος για ${esc(c.name)}" aria-expanded="${openPal===i}"></button><button type="button" class="cicon" data-oic="${i}" style="--c:${esc(c.color)}" aria-label="Εικονίδιο για ${esc(c.name)}" aria-expanded="${openIc===i}">${svgI(c.icon,18)||"·"}</button><input type="text" value="${esc(c.name)}" data-n="${i}" maxlength="40" aria-label="Όνομα ημερολογίου"><button type="button" class="cgrp ${c.grp}" data-grp="${i}" title="Σετ: πάτα για αλλαγή" aria-label="Σετ ${c.grp==="h"?"Νοσοκομείο":c.grp==="b"?"Νοσοκομείο και Προσωπικά":"Προσωπικά"}"><span class="l">${c.grp==="h"?"Νοσοκ.":c.grp==="b"?"Νοσοκ.+Προσ.":"Προσ."}</span><span class="s">${c.grp==="h"?"Ν":c.grp==="b"?"Ν+Π":"Π"}</span></button><button type="button" class="btn icon" data-del="${i}" aria-label="Διαγραφή ${esc(c.name)}">×</button></div>${openPal===i?`<div class="palbox"><div class="colors grid">${PALETTE.map((p,j)=>`<button type="button" class="sw2${p===c.color?" on":""}" data-pc="${p}" style="--c:${p}" title="${colorName(j)}" aria-label="${colorName(j)}"></button>`).join("")}</div><label class="chk" style="margin-top:8px">Δικό μου χρώμα: <input type="color" data-i="${i}" value="${esc(c.color)}" aria-label="Δικό μου χρώμα για ${esc(c.name)}"></label></div>`:""}${openIc===i?`<div class="palbox">${iconGrid(c.icon,"data-pic")}<button type="button" class="btn" data-pic="" style="margin-top:6px">∅ Χωρίς εικονίδιο</button></div>`:""}`).join("");
  };
  dlg("Ημερολόγια και χρώματα","Το κουτάκι εμφανίζει ή κρύβει το ημερολόγιο σε όλες τις συσκευές σου. Πάτα το χρώμα ή το εικονίδιο για να τα αλλάξεις, και το «Νοσοκ./Προσ.» για το σετ στο οποίο ανήκει (ξανά πάτημα: «Νοσοκ.+Προσ.» = και στα δύο).",`
    <div class="catlist" id="catList"></div>
    <div class="actions" style="justify-content:flex-start"><button type="button" class="btn" id="catAdd">+ Νέο ημερολόγιο</button></div>
    <div id="catConf"></div>
    <h4 class="sph">Ειδικά χρώματα</h4><div class="splist" id="spList"></div>
    <details class="more-fields" style="margin-top:10px"><summary>Μεταφορά όλων των events από ένα ημερολόγιο σε άλλο</summary>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px"><select id="mvFrom">${UC().map(c=>`<option value="${esc(c.id)}">${esc(c.name)} (${Object.values(events).filter(e=>e.cat===c.id).length})</option>`).join("")}</select><span>→</span><select id="mvTo">${UC().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select><button type="button" class="btn" id="mvGo">Μεταφορά</button></div></details>
    <div class="actions"><button type="button" class="btn" data-close>Άκυρο</button><button type="button" class="btn primary" id="catSave">Αποθήκευση</button></div>`);
  const drawSp=()=>{$("spList").innerHTML=[["imp","❗ Σημαντικά"],["done","✓ Ολοκληρωμένα"]].map(([k,l])=>`<div class="sprow"><button type="button" class="cswatch" data-sp="${k}" style="--c:${esc(spc[k])}" aria-label="Χρώμα για ${l}" aria-expanded="${openSp===k}"></button><span>${l}</span></div>${openSp===k?`<div class="palbox"><div class="colors grid">${PALETTE.map((p,j)=>`<button type="button" class="sw2${p===spc[k]?" on":""}" data-spc="${p}" style="--c:${p}" title="${colorName(j)}" aria-label="${colorName(j)}"></button>`).join("")}</div>${k==="imp"?`<button type="button" class="btn" data-spc="${IMP_C}" style="margin-top:6px">↺ Αρχικό κόκκινο</button>`:""}</div>`:""}`).join("")};
  draw();drawSp();
  $("spList").addEventListener("click",e=>{const o=e.target.closest("[data-sp]");if(o){openSp=openSp===o.dataset.sp?"":o.dataset.sp;drawSp();return}
    const p=e.target.closest("[data-spc]");if(p&&openSp){spc[openSp]=p.dataset.spc;drawSp()}});
  $("catList").addEventListener("input",e=>{const t=e.target;if(t.dataset.i!=null){list[t.dataset.i].color=t.value;const sw=$("catList").querySelector(`[data-open="${t.dataset.i}"]`);sw&&sw.style.setProperty("--c",t.value)}if(t.dataset.n!=null)list[t.dataset.n].name=t.value;if(t.dataset.s!=null)list[t.dataset.s].show=t.checked});
  $("catList").addEventListener("change",e=>{const t=e.target;if(t.dataset.s!=null)list[t.dataset.s].show=t.checked});
  $("catList").addEventListener("click",e=>{
    const o=e.target.closest("[data-open]");if(o){const i=+o.dataset.open;openPal=openPal===i?-1:i;openIc=-1;draw();return}
    const gb=e.target.closest("[data-grp]");if(gb){const i=+gb.dataset.grp;list[i].grp=list[i].grp==="h"?"p":list[i].grp==="p"?"b":"h";draw();return}
    const oi=e.target.closest("[data-oic]");if(oi){const i=+oi.dataset.oic;openIc=openIc===i?-1:i;openPal=-1;draw();return}
    const pi=e.target.closest("[data-pic]");if(pi&&openIc>=0){list[openIc].icon=pi.dataset.pic;openIc=-1;draw();return}
    const pc=e.target.closest("[data-pc]");if(pc&&openPal>=0){list[openPal].color=pc.dataset.pc;draw();return}
    const b=e.target.closest("[data-del]");if(!b)return;const i=+b.dataset.del;
    const n=Object.values(events).filter(ev=>ev.cat===list[i].id).length;
    if(n){$("catConf").innerHTML=`<div class="msg">Το «${esc(list[i].name)}» έχει ${n} event. Αν το διαγράψεις, θα μείνουν χωρίς ημερολόγιο. <button type="button" class="btn danger" id="cYes">Διαγραφή</button><button type="button" class="btn" id="cNo">Όχι</button></div>`;
      $("cYes").onclick=()=>{list.splice(i,1);$("catConf").innerHTML="";draw()};$("cNo").onclick=()=>$("catConf").innerHTML="";}
    else{list.splice(i,1);draw()}
  });
  $("mvGo").onclick=()=>{const f=$("mvFrom").value,t=$("mvTo").value;if(f===t)return;const ids=Object.entries(events).filter(([,e])=>e.cat===f).map(([id])=>id);if(!ids.length){toast("Δεν υπάρχουν events σε αυτό το ημερολόγιο");return}
    const bak=ids.map(id=>[id,{...events[id]}]);ids.forEach(id=>saveEvent(id,{...events[id],cat:t}));close();toast(`Μεταφέρθηκαν ${ids.length} events`,()=>bak.forEach(([id,e])=>saveEvent(id,e)))};
  if($("catPreset"))$("catPreset").onclick=()=>{const P=[[/εφημ/,"#374151"],[/ιατρ/,"#2563eb"],[/ηεγ|eeg/,"#6d4ee0"],[/μάθημ|μαθημ|ειδικευ/,"#0891b2"],[/επίσκ|επισκ/,"#e8590c"],[/συνέδρ|συνεδρ|διάλεξ/,"#b45309"],[/συνάντ|συναντ/,"#0f8b7d"],[/άδει|αδει/,"#8a5a2b"],[/planned|προγραμμ/,"#c0247a"],[/προσωπ/,"#a23ad6"],[/γενέθ|γενεθ|επέτ|birthday/,"#e46a9a"],[/διάβ|διαβ/,"#4d7c0f"],[/άλλο|αλλο/,"#9aa1ab"]];
    let n=0;list.forEach(c=>{const nm=(c.name||"").toLowerCase();const m=P.find(([r])=>r.test(nm));if(m){c.color=m[1];n++}});openPal=-1;openIc=-1;draw();toast(n?`Άλλαξαν ${n} χρώματα. Δες τα και πάτα Αποθήκευση (ή Άκυρο).`:"Δεν βρέθηκαν ημερολόγια με γνωστά ονόματα")};
  $("catAdd").onclick=()=>{const used=new Set(list.map(c=>c.color));list.push({id:newId("c-"),name:"Νέο ημερολόγιο",color:PALETTE.filter((c,j)=>j%5===2).find(c=>!used.has(c))||PALETTE[(list.length*5+2)%PALETTE.length],show:true,icon:"dot"});openPal=list.length-1;openIc=-1;draw();
    const ins=$("catList").querySelectorAll('input[type=text]');const last=ins[ins.length-1];last.focus();last.select()};
  $("catSave").onclick=()=>{const dOld=cats.find(c=>c.id==="c-done")||{id:"c-done",name:"Ολοκληρωμένα",show:true},iOld=cats.find(c=>c.id==="c-imp")||{id:"c-imp",name:"Σημαντικά",show:true};
    saveCats([...list.map(c=>({...c,name:c.name.trim()||"Χωρίς όνομα"})),{...dOld,color:spc.done},...(spc.imp!==IMP_C||cats.some(c=>c.id==="c-imp")?[{...iOld,color:spc.imp}]:[])]);close();toast("Τα ημερολόγια αποθηκεύτηκαν")};
}

/* ---------- Change password ---------- */
// Re-authenticate (password + 6-digit code when 2FA is on). codeEl: input shown when a code is needed.
async function reauthPw(pw,codeRow,codeEl){const u=auth.currentUser;
  try{await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,pw))}
  catch(err){if(err.code!=="auth/multi-factor-auth-required")throw err;const r=getMultiFactorResolver(auth,err);
    const code=(codeEl.value||"").replace(/\D/g,"");if(code.length!==6){codeRow.hidden=false;codeEl.focus();const e2=new Error("need-code");e2.code="need-code";throw e2}
    await r.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(totpHint(r).uid,code))}}
function open2fa(){
  const u=auth.currentUser,mf=multiFactor(u),on=mf.enrolledFactors.filter(f=>f.factorId===TotpMultiFactorGenerator.FACTOR_ID);
  if(on.length){
    dlg("Ασφάλεια σύνδεσης (2FA)","Το 2FA είναι ενεργό.",`<form id="mf"><p class="kbd">Συνδεδεμένη εφαρμογή: <b>${esc(on[0].displayName||"Κινητό")}</b>, από ${esc(new Date(on[0].enrollmentTime).toLocaleDateString("el-GR"))}. Σε κάθε νέα σύνδεση ζητείται ο 6ψήφιος κωδικός.</p>
      <details class="more-fields"><summary>Απενεργοποίηση 2FA</summary><div>
      <label>Κωδικός planner<input id="mPw" type="password" autocomplete="current-password" required></label>
      <label id="mCodeRow">6ψήφιος κωδικός από την εφαρμογή<input id="mCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      <div id="mMsg"></div><div class="actions"><button class="btn danger" type="submit" id="mBtn">Απενεργοποίηση</button></div></div></details>
      <div class="actions"><button type="button" class="btn primary" data-close>Κλείσιμο</button></div></form>`);
    $("mf").onsubmit=async e=>{e.preventDefault();$("mBtn").disabled=true;
      try{await reauthPw($("mPw").value,$("mCodeRow"),$("mCode"));await multiFactor(auth.currentUser).unenroll(on[0]);close();toast("Το 2FA απενεργοποιήθηκε")}
      catch(err){showMsg($("mMsg"),AUTH_MSG[err.code]||"Δεν έγινε ("+err.code+").");$("mBtn").disabled=false}};
    return;
  }
  dlg("Ασφάλεια σύνδεσης (2FA)","Σε κάθε νέα σύνδεση θα ζητείται και ένας 6ψήφιος κωδικός από εφαρμογή στο κινητό σου (π.χ. Proton Pass).",`<form id="mf">
    <div id="mStep1"><label>Γράψε τον κωδικό του planner για να ξεκινήσεις<input id="mPw" type="password" autocomplete="current-password" required></label>
      <label id="mCodeRow" hidden>6ψήφιος κωδικός<input id="mCode0" inputmode="numeric" maxlength="6"></label></div>
    <div id="mStep2" hidden>
      <p><b>1.</b> Στο Proton Pass (ή άλλη εφαρμογή κωδικών): νέο στοιχείο → «2FA / TOTP» → σάρωσε τον κωδικό QR. Στο iPhone μπορείς και να πατήσεις τον σύνδεσμο.</p>
      <div class="qrbox" id="mQr"></div>
      <p class="kbd">Ή γράψε χειροκίνητα το κλειδί: <code id="mKey" class="totpkey"></code></p>
      <p class="kbd"><a id="mLink" href="#">Άνοιγμα στην εφαρμογή κωδικών (στο κινητό)</a></p>
      <p><b>2.</b> Γράψε τον 6ψήφιο κωδικό που δείχνει τώρα η εφαρμογή:</p>
      <label>Κωδικός<input id="mCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      <p class="kbd">Το κλειδί εμφανίζεται μόνο τώρα. Μην το στείλεις σε κανέναν και μην το βάλεις σε chat. Αν το αποθηκεύσεις στο Proton Pass, δεν κλειδώνεσαι έξω αν χάσεις το κινητό.</p></div>
    <div id="mMsg"></div>
    <div class="actions"><button type="button" class="btn" data-close>Άκυρο</button><button type="submit" class="btn primary" id="mBtn">Συνέχεια</button></div></form>`);
  let secret=null;
  $("mf").onsubmit=async e=>{e.preventDefault();$("mBtn").disabled=true;showMsg($("mMsg"),"");
    try{
      if(!secret){await reauthPw($("mPw").value,$("mCodeRow"),$("mCode0"));
        secret=await TotpMultiFactorGenerator.generateSecret(await multiFactor(auth.currentUser).getSession());
        const url=secret.generateQrCodeUrl(auth.currentUser.email,"Planner");
        try{const q=qrcode(0,"M");q.addData(url);q.make();$("mQr").innerHTML=q.createSvgTag({cellSize:5,margin:2,scalable:true})}catch(x){$("mQr").textContent=""}
        $("mKey").textContent=secret.secretKey.replace(/(.{4})/g,"$1 ").trim();$("mLink").href=url;
        $("mStep1").hidden=true;$("mStep2").hidden=false;$("mBtn").textContent="Ενεργοποίηση";setTimeout(()=>$("mCode").focus(),50)}
      else{const code=$("mCode").value.replace(/\D/g,"");
        await multiFactor(auth.currentUser).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret,code),"Κινητό");
        close();toast("Το 2FA ενεργοποιήθηκε ✓")}
    }catch(err){showMsg($("mMsg"),err.code==="need-code"?"Γράψε και τον 6ψήφιο κωδικό.":AUTH_MSG[err.code]||"Δεν έγινε ("+(err.code||err.message)+").",err.code==="need-code"?"ok":"")}
    if($("mBtn"))$("mBtn").disabled=false};
}
function openPass(){
  dlg("Αλλαγή κωδικού","Για ασφάλεια γράψε πρώτα τον τωρινό κωδικό.",`
    <form id="pf">
      <label>Τωρινός κωδικός<input id="pOld" type="password" autocomplete="current-password" required></label>
      <label>Νέος κωδικός<input id="pNew" type="password" autocomplete="new-password" minlength="6" required></label>
      <label>Νέος κωδικός ξανά<input id="pNew2" type="password" autocomplete="new-password" minlength="6" required></label>
      <label id="pCodeRow" hidden>6ψήφιος κωδικός από την εφαρμογή<input id="pCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      <div id="pMsg"></div>
      <div class="actions"><button type="button" class="btn" data-close>Άκυρο</button><button type="submit" class="btn primary" id="pBtn">Αλλαγή</button></div>
    </form>`);
  $("pf").onsubmit=async e=>{e.preventDefault();
    const a=$("pNew").value,b=$("pNew2").value;
    if(a!==b){showMsg($("pMsg"),"Οι δύο νέοι κωδικοί δεν είναι ίδιοι.");return}
    $("pBtn").disabled=true;
    try{const u=auth.currentUser;await reauthPw($("pOld").value,$("pCodeRow"),$("pCode"));await updatePassword(u,a);close();toast("Ο κωδικός άλλαξε")}
    catch(err){showMsg($("pMsg"),err.code==="need-code"?"Γράψε και τον 6ψήφιο κωδικό από την εφαρμογή.":AUTH_MSG[err.code]||"Δεν άλλαξε ("+err.code+").",err.code==="need-code"?"ok":"");$("pBtn").disabled=false}
  };
}

/* ---------- Notifications (while the app is open) ---------- */
let alertTimers=[];
function scheduleAlerts(){
  alertTimers.forEach(clearTimeout);alertTimers=[];
  if(!("Notification" in window)||Notification.permission!=="granted"||pushOn())return;
  const now=Date.now(),T=todayK(),E=byDate(T,addDays(T,8)),seen=new Set();
  for(const list of Object.values(E))for(const e of list){
    if(e.i!==0)continue;const sig=e.id+e.occ;if(seen.has(sig))continue;seen.add(sig);
    for(const n of[1,2]){const at=alertAt(e,n,e.occ);if(at&&at>now&&at-now<7*864e5)alertTimers.push(setTimeout(()=>notify(e),at-now))}
  }
  for(const t0 of openTasks())for(const n of[1,2]){const t=tEff(t0);const at=alertAt(t,n,t.due||taskDeadline(t));if(at&&at>now&&at-now<7*864e5)alertTimers.push(setTimeout(()=>notify({...t,start:"",occ:t.due||taskDeadline(t)}),at-now))}
}
function notify(e){
  const body=[e.start?`${e.start}${e.end?"–"+e.end:""}`:"Ολοήμερο",e.location].filter(Boolean).join(" · ");
  try{if(swReg&&swReg.showNotification)swReg.showNotification(e.title,{body,icon:"icon-192.png",tag:e.id+e.occ});else new Notification(e.title,{body,icon:"icon-192.png"})}catch(err){}
}
/* ---------- Push notifications (sent by the Cloudflare worker even when the app is closed) ---------- */
const pushOn=()=>{try{return localStorage.getItem("planner-push")==="1"}catch(e){return false}};
const setPushFlag=v=>{try{v?localStorage.setItem("planner-push","1"):localStorage.removeItem("planner-push")}catch(e){}};
async function sha(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,32)}
const deviceName=()=>{const u=navigator.userAgent;return /iPhone/.test(u)?"iPhone":/iPad/.test(u)?"iPad":/Android/.test(u)?"Android":/Windows/.test(u)?"Windows":/Mac/.test(u)?"Mac":"Συσκευή"};
async function enablePush(){
  if(!("Notification" in window))throw new Error("unsupported");
  if(!(await isSupported()))throw new Error("unsupported");
  const p=await Notification.requestPermission();if(p!=="granted")throw new Error("denied");
  const reg=await swReady;if(!reg)throw new Error("no-sw");
  const token=await getToken(getMessaging(fb),{vapidKey:VAPID,serviceWorkerRegistration:reg});
  if(!token)throw new Error("no-token");
  const id=await sha(token);
  await setDoc(doc(fs,"users",uid,"devices",id),{token,name:deviceName(),ua:navigator.userAgent.slice(0,200),created:Date.now()});
  try{localStorage.setItem("planner-push-id",id)}catch(e){}
  setPushFlag(true);scheduleAlerts();queueAlertSync(true);
}
async function disablePush(){
  try{const id=localStorage.getItem("planner-push-id");if(id)await deleteDoc(doc(fs,"users",uid,"devices",id))}catch(e){}
  try{await deleteToken(getMessaging(fb))}catch(e){}
  setPushFlag(false);scheduleAlerts();
}
// Keep users' due reminders in the top-level "alerts" collection, one document per reminder,
// for the next 60 days. Every device computes the same ids, so this is safe to run anywhere.
let alertSyncT=null;
function queueAlertSync(now){clearTimeout(alertSyncT);alertSyncT=setTimeout(syncAlerts,now?100:4000)}
async function syncAlerts(){
  if(!uid||!navigator.onLine)return;
  const T=todayK(),E=byDateAll(T,addDays(T,60)),want={},nowMs=Date.now();
  for(const e of E){
    for(const n of[1,2]){
      const at=alertAt(e,n,e.occ);if(!at||at<nowMs-60000)continue;
      const id=`${uid}_${e.id}_${e.occ}_${alertKey(e,n)}`.replace(/[^A-Za-z0-9_-]/g,"");
      const when=e.start?`${e.start}${e.end?"–"+e.end:""}`:"Ολοήμερο";
      const day=e.occ===todayK()?"Σήμερα":fmtShort(e.occ);
      want[id]={uid,at:Timestamp.fromMillis(at),title:e.title,body:[`${day} · ${when}`,e.location].filter(Boolean).join(" · "),tag:`${e.id}_${e.occ}`};
    }
  }
  for(const t0 of openTasks()){const t=tEff(t0),k=t.due||taskDeadline(t);
    for(const n of[1,2]){const at=alertAt(t,n,k);if(!at||at<nowMs-60000||at>nowMs+61*864e5)continue;
      const id=`${uid}_${t.id}_${k}_${alertKey(t,n)}`.replace(/[^A-Za-z0-9_-]/g,"");
      want[id]={uid,at:Timestamp.fromMillis(at),title:"☐ "+t.title,body:`Εργασία · έως ${k===todayK()?"σήμερα":fmtShort(k)}`,tag:`${t.id}_${k}`}}}
  try{
    const have={};(await getDocs(query(collection(fs,"alerts"),where("uid","==",uid)))).forEach(d=>{have[d.id]=d.data()});
    for(const id of Object.keys(have))if(!want[id])await deleteDoc(doc(fs,"alerts",id));
    for(const[id,v]of Object.entries(want)){const h=have[id];if(h&&h.title===v.title&&h.body===v.body&&h.at&&h.at.toMillis()===v.at.toMillis())continue;await setDoc(doc(fs,"alerts",id),v)}
  }catch(err){console.warn("alert sync",err)}
}
// every occurrence (all calendars, hidden ones too: hiding a calendar does not silence it), once per occurrence
function byDateAll(from,to){
  const out=[];
  for(const[id,ev]of Object.entries(events))for(const s of occurrences(ev,from,to))out.push({id,occ:s,...ev});
  return out;
}
function openNotif(){
  const supported="Notification" in window,perm=supported?Notification.permission:"unsupported",on=pushOn()&&perm==="granted";
  const ios=/iPhone|iPad/.test(navigator.userAgent),standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
  dlg("Ειδοποιήσεις","",`
    <p>Οι ειδοποιήσεις που ορίζεις σε κάθε event έρχονται <b>και με κλειστή την εφαρμογή</b>, σε κάθε συσκευή όπου τις ενεργοποιήσεις εδώ. Ενεργοποίησέ τις μία φορά σε κάθε συσκευή (iPhone, PC, λάπτοπ).</p>
    ${ios&&!standalone?'<div class="msg">Στο iPhone οι ειδοποιήσεις δουλεύουν μόνο όταν το planner ανοίγει από το εικονίδιο της αρχικής οθόνης. Άνοιξέ το από εκεί και έλα ξανά εδώ.</div>':""}
    <div id="nMsg">${!supported?'<div class="msg">Αυτός ο browser δεν υποστηρίζει ειδοποιήσεις.</div>':on?'<div class="msg ok">Οι ειδοποιήσεις είναι ενεργές σε αυτή τη συσκευή.</div>':perm==="denied"?'<div class="msg">Τις έχεις μπλοκάρει για αυτή τη σελίδα. Άλλαξέ το από τις ρυθμίσεις του browser ή του iPhone (Ρυθμίσεις → Γνωστοποιήσεις → Planner).</div>':""}</div>
    <div class="actions"><button type="button" class="btn" data-close>Κλείσιμο</button>${supported&&!on&&perm!=="denied"?'<button type="button" class="btn primary" id="nOn">Ενεργοποίηση σε αυτή τη συσκευή</button>':""}${on?'<button type="button" class="btn" id="nOff">Απενεργοποίηση εδώ</button><button type="button" class="btn primary" id="nTest">Δοκιμή σε 1 λεπτό</button>':""}</div>`);
  $("nOn")&&($("nOn").onclick=async()=>{$("nOn").disabled=true;showMsg($("nMsg"),"Ενεργοποίηση…","info");
    try{await enablePush();openNotif();toast("Οι ειδοποιήσεις ενεργοποιήθηκαν σε αυτή τη συσκευή")}
    catch(err){const m={unsupported:"Αυτή η συσκευή ή ο browser δεν υποστηρίζει ειδοποιήσεις.",denied:"Δεν δόθηκε άδεια για ειδοποιήσεις."}[err.message]||("Δεν ενεργοποιήθηκαν: "+(err.code||err.message));showMsg($("nMsg"),m);$("nOn").disabled=false}});
  $("nOff")&&($("nOff").onclick=async()=>{await disablePush();openNotif();toast("Απενεργοποιήθηκαν σε αυτή τη συσκευή")});
  $("nTest")&&($("nTest").onclick=async()=>{
    const at=Date.now()+60000,id=`${uid}_test_${at}`;
    await setDoc(doc(fs,"alerts",id),{uid,at:Timestamp.fromMillis(at),title:"Δοκιμή ειδοποίησης",body:"Αν τη βλέπεις, όλα δουλεύουν.",tag:"test"});
    close();toast("Η δοκιμή θα έρθει σε 1–2 λεπτά. Μπορείς να κλείσεις την εφαρμογή.");
  });
}

/* ---------- Export .ics ---------- */
function icsText(){
  const e=s=>String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
  const d8=k=>k.replace(/-/g,""),t6=t=>t.replace(":","")+"00";
  const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  const BYDAY=["SU","MO","TU","WE","TH","FR","SA"];
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Planner//EL","CALSCALE:GREGORIAN","X-WR-CALNAME:Planner","X-WR-TIMEZONE:Europe/Athens"];
  for(const[id,v]of Object.entries(events)){
    L.push("BEGIN:VEVENT",`UID:${id}@planner-ppelek`,`DTSTAMP:${stamp}`);
    const endK=v.endDate||v.date;
    if(v.start){L.push(`DTSTART;TZID=Europe/Athens:${d8(v.date)}T${t6(v.start)}`,`DTEND;TZID=Europe/Athens:${d8(endK)}T${t6(v.end&&(v.endDate||v.end>v.start)?v.end:v.start)}`)}
    else{L.push(`DTSTART;VALUE=DATE:${d8(v.date)}`,`DTEND;VALUE=DATE:${d8(addDays(endK,1))}`)}
    if(isSeries(v)){
      const wd=parse(v.date).getDay(),{n}=nthInfo(v.date);
      const r={daily:"FREQ=DAILY",weekdays:"FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",weekly:"FREQ=WEEKLY",biweekly:"FREQ=WEEKLY;INTERVAL=2",monthly:"FREQ=MONTHLY","monthly-nth":`FREQ=MONTHLY;BYDAY=${n}${BYDAY[wd]}`,yearly:"FREQ=YEARLY",custom:(()=>{const N=+v.rint||1,u=v.runit||"w";return `FREQ=${{d:"DAILY",w:"WEEKLY",m:"MONTHLY",y:"YEARLY"}[u]}${N>1?";INTERVAL="+N:""}${u==="w"&&v.rdays&&v.rdays.length?";BYDAY="+v.rdays.map(x=>BYDAY[x]).join(","):""}`})()}[v.repeat];
      L.push(`RRULE:${r}${v.until?";UNTIL="+(v.start?d8(addDays(v.until,1))+"T000000Z":d8(v.until)):""}`);
      for(const x of v.exdates||[])L.push(v.start?`EXDATE;TZID=Europe/Athens:${d8(x)}T${t6(v.start)}`:`EXDATE;VALUE=DATE:${d8(x)}`);
    }
    L.push(`SUMMARY:${e(v.title)}`);
    const loc=[v.location,v.address].filter(Boolean).join(", ");if(loc)L.push(`LOCATION:${e(loc)}`);
    if(v.lat!=null&&v.lon!=null)L.push(`GEO:${v.lat};${v.lon}`);
    if(v.url)L.push(`URL:${v.url}`);
    const c=catOf(v);if(c)L.push(`CATEGORIES:${e(c.name)}`);
    if(v.note)L.push(`DESCRIPTION:${e(v.note)}`);
    for(const a of [v.alert1,v.alert2])if(a!=null&&a>=0)L.push("BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${e(v.title)}`,`TRIGGER:-PT${a}M`,"END:VALARM");
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(l=>{let o="";while(l.length>74){o+=l.slice(0,74)+"\r\n ";l=l.slice(74)}return o+l}).join("\r\n");
}

/* ---------- Import .ics (Apple iCloud, Outlook, Google) ---------- */
function icsParse(text){
  const lines=text.replace(/\r\n/g,"\n").replace(/\n[ \t]/g,"").split("\n");
  const evs=[];let cur=null,inAlarm=false;
  const unesc=v=>v.replace(/\\n/gi,"\n").replace(/\\,/g,",").replace(/\\;/g,";").replace(/\\\\/g,"\\");
  for(const ln of lines){
    if(ln==="BEGIN:VEVENT"){cur={ex:[],alarms:[]};continue}
    if(ln==="END:VEVENT"){if(cur)evs.push(cur);cur=null;continue}
    if(!cur)continue;
    if(ln==="BEGIN:VALARM"){inAlarm=true;continue}if(ln==="END:VALARM"){inAlarm=false;continue}
    const i=ln.indexOf(":");if(i<0)continue;const head=ln.slice(0,i),val=ln.slice(i+1);const [name,...pp]=head.split(";");const params={};pp.forEach(x=>{const [a,b]=x.split("=");params[a.toUpperCase()]=b});
    const N=name.toUpperCase();
    if(inAlarm){if(N==="TRIGGER")cur.alarms.push(val);continue}
    if(N==="SUMMARY")cur.title=unesc(val);else if(N==="DESCRIPTION")cur.note=unesc(val);else if(N==="LOCATION")cur.location=unesc(val);else if(N==="URL")cur.url=val;
    else if(N==="UID")cur.uid=val;else if(N==="RECURRENCE-ID")cur.rid={v:val,p:params};else if(N==="RRULE")cur.rrule=val;else if(N==="STATUS")cur.status=val;
    else if(N==="DTSTART")cur.ds={v:val,p:params};else if(N==="DTEND")cur.de={v:val,p:params};else if(N==="DURATION")cur.dur=val;
    else if(N==="EXDATE")val.split(",").forEach(v=>cur.ex.push({v,p:params}));
  }
  return evs;
}
function icsTime(o){ // -> {k:"YYYY-MM-DD", t:"HH:MM"|""} in local (Athens) time
  if(!o)return null;const v=o.v.trim();
  if(o.p.VALUE==="DATE"||/^\d{8}$/.test(v))return {k:`${v.slice(0,4)}-${v.slice(4,6)}-${v.slice(6,8)}`,t:""};
  const m=v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);if(!m)return null;
  if(m[7]){const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]));return {k:kOf(d),t:pad(d.getHours())+":"+pad(d.getMinutes())}}
  return {k:`${m[1]}-${m[2]}-${m[3]}`,t:`${m[4]}:${m[5]}`};
}
function icsRepeat(rr,startK){
  if(!rr)return {repeat:"none",until:"",count:0};
  const P={};rr.split(";").forEach(x=>{const [a,b]=x.split("=");P[a]=b});
  let until="";if(P.UNTIL){const u=icsTime({v:P.UNTIL,p:{}});if(u)until=u.k}
  const iv=+(P.INTERVAL||1);
  const count=P.COUNT&&!until?Math.max(1,+P.COUNT||1):0; /* turned into a real «until» in icsToEvents */
  if(P.FREQ==="DAILY"&&iv===1)return {repeat:"daily",until,count};
  if(P.FREQ==="WEEKLY"&&P.BYDAY==="MO,TU,WE,TH,FR")return {repeat:"weekdays",until,count};
  if(P.FREQ==="WEEKLY"&&iv===1&&(!P.BYDAY||!P.BYDAY.includes(",")))return {repeat:"weekly",until,count};
  if(P.FREQ==="WEEKLY"&&iv===2&&(!P.BYDAY||!P.BYDAY.includes(",")))return {repeat:"biweekly",until,count};
  if(P.FREQ==="MONTHLY"&&iv===1&&P.BYDAY&&/^-?\d/.test(P.BYDAY))return {repeat:"monthly-nth",until,count};
  if(P.FREQ==="MONTHLY"&&iv===1)return {repeat:"monthly",until,count};
  if(P.FREQ==="YEARLY"&&iv===1)return {repeat:"yearly",until,count};
  const U={DAILY:"d",WEEKLY:"w",MONTHLY:"m",YEARLY:"y"}[P.FREQ];
  if(U&&!P.BYSETPOS&&!P.BYMONTHDAY&&!(U!=="w"&&P.BYDAY)){const BD=["SU","MO","TU","WE","TH","FR","SA"];const rd=U==="w"&&P.BYDAY?P.BYDAY.split(",").map(x=>BD.indexOf(x.replace(/^[-+\d]+/,""))).filter(x=>x>=0):[];return {repeat:"custom",rint:iv,runit:U,rdays:rd,until,count}}
  return {repeat:"unsupported",until,count};
}
const icsAlarm=tr=>{const m=(tr||"").match(/^(-)?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/);if(!m)return -1;const mins=(+(m[2]||0))*10080+(+(m[3]||0))*1440+(+(m[4]||0))*60+(+(m[5]||0));const ok=ALERTS.map(a=>a[0]).filter(x=>x>=0);return ok.reduce((b,x)=>Math.abs(x-mins)<Math.abs(b-mins)?x:b,ok[0])};
function icsToEvents(list){
  const out=[],skipped={cancel:0,unsup:0,bad:0};
  const masters=list.filter(e=>!e.ridOverride);
  for(const e of masters){
    if(e.status==="CANCELLED"){skipped.cancel++;continue}
    const s=icsTime(e.ds);if(!s||!e.title&&!s){skipped.bad++;continue}
    let en=icsTime(e.de);
    const allDay=!s.t;
    let endDate="",end="";
    if(allDay){if(en&&en.k>addDays(s.k,1))endDate=addDays(en.k,-1)}
    else{if(en){if(en.k>s.k)endDate=en.k;end=en.t}else if(e.dur){const m=e.dur.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);if(m){end=fromMin(Math.min(1439,toMin(s.t)+(+(m[1]||0))*60+(+(m[2]||0))))}}}
    const rp=icsRepeat(e.rrule,s.k);if(rp.repeat==="unsupported"){skipped.unsup++;rp.repeat="none"}
    if(rp.count&&rp.repeat!=="none"){ /* «after N times»: the date of the N-th occurrence (EXDATEs still count, as in RFC 5545) */
      const st={daily:1,weekdays:2,weekly:7,biweekly:14,monthly:31,"monthly-nth":35,yearly:366,custom:({d:1,w:7,m:31,y:366}[rp.runit]||7)*(rp.rint||1)}[rp.repeat]||7;
      const occ=occurrences({date:s.k,repeat:rp.repeat,rint:rp.rint,runit:rp.runit,rdays:rp.rdays},s.k,addDays(s.k,Math.min(36500,rp.count*st*2+62)));
      rp.until=occ[Math.min(rp.count,occ.length)-1]||""}
    const ex=e.ex.map(x=>{const t=icsTime(x);return t&&t.k}).filter(Boolean);
    const al=e.alarms.map(icsAlarm).filter(x=>x>=0);
    out.push({title:(e.title||"Χωρίς τίτλο").slice(0,200),date:s.k,endDate,start:s.t,end:endDate&&!allDay?end:end,note:(e.note||"").slice(0,4000),location:(e.location||"").slice(0,200),address:"",lat:null,lon:null,url:e.url||"",alert1:al[0]??-1,alert2:al[1]??-1,cat:"",hex:"",repeat:rp.repeat,until:rp.until,...(rp.repeat==="custom"?{rint:rp.rint,runit:rp.runit,rdays:rp.rdays}:{}),exdates:ex,uid:e.uid||""});
  }
  return {out,skipped};
}
function openImport(){
  dlg("Εισαγωγή από .ics","Διάλεξε ένα αρχείο .ics από το Apple Calendar (iCloud), το Outlook ή το Google. Το αρχείο διαβάζεται μόνο εδώ, στη συσκευή σου, και τα events αποθηκεύονται στο δικό σου Firebase.",`
   <div class="impbox"><input type="file" id="impFile" accept=".ics,text/calendar"></div><div id="impRes"></div>
   <details class="more-fields" id="impUndoBox"><summary>Αναίρεση παλιάς εισαγωγής…</summary><div id="impUndo"></div></details>
   <div class="actions"><button type="button" class="btn" data-close>Κλείσιμο</button></div>`);
  const drawUndo=()=>{const all=[...Object.entries(events).map(([id,v])=>({col:"events",id,v})),...Object.entries(tasks).map(([id,v])=>({col:"tasks",id,v}))].filter(x=>x.v&&x.v.uid&&x.v.created).sort((a,b)=>a.v.created-b.v.created);
    const groups=[];for(const x of all){const g=groups[groups.length-1];if(g&&x.v.created-g.last<120000){g.items.push(x);g.last=x.v.created}else groups.push({first:x.v.created,last:x.v.created,items:[x]})}
    const fmt=ms=>{const d=new Date(ms);return `${d.getDate()}/${d.getMonth()+1} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
    $("impUndo").innerHTML=groups.length?`<p class="kbd">Κάθε γραμμή είναι μία εισαγωγή. Σβήνει μόνο όσα μπήκαν τότε από .ics (με Αναίρεση μετά).</p>`+groups.slice().reverse().map((g,ri)=>{const i=groups.length-1-ri,ne=g.items.filter(x=>x.col==="events").length,nt=g.items.length-ne,nd=g.items.filter(x=>x.v.done).length;
      return `<div class="undorow"><span><b>${fmt(g.first)}</b> · ${[ne?ne+" events":"",nt?nt+" εργασίες":""].filter(Boolean).join(" + ")}${nd?` (${nd} ολοκληρωμένα)`:""}<small>${esc(g.items.slice(0,3).map(x=>x.v.title).join(" · "))}${g.items.length>3?" …":""}</small></span><button type="button" class="btn danger" data-undoimp="${i}">Σβήσιμο</button></div>`}).join(""):`<p class="kbd">Δεν βρέθηκαν εισαγωγές.</p>`;
    $("impUndo").querySelectorAll("[data-undoimp]").forEach(b=>b.onclick=async()=>{const g=groups[+b.dataset.undoimp];
      if(b.dataset.armed!=="1"){b.dataset.armed="1";b.textContent=`Σίγουρα; ${g.items.length} στοιχεία`;return}
      b.disabled=true;const bak=g.items.map(x=>({...x,v:{...x.v}}));let n=0;
      for(const x of g.items){del(x.col,x.id,x.col==="events"?events:tasks);n++;if(n%40===0){b.textContent=`Σβήσιμο… ${n}/${g.items.length}`;await new Promise(r=>setTimeout(r,250))}}
      close();toast(`Σβήστηκαν ${n} στοιχεία της εισαγωγής ${fmt(g.first)}`,async()=>{let k=0;for(const x of bak){put(x.col,x.id,x.v,x.col==="events"?events:tasks);if(++k%40===0)await new Promise(r=>setTimeout(r,250))}toast("Επανήλθαν")})})};
  $("impUndoBox").ontoggle=()=>{if($("impUndoBox").open)drawUndo()};
  $("impFile").onchange=async()=>{
    const f=$("impFile").files[0];if(!f)return;const txt=await f.text();
    const raw=icsParse(txt),masters={};for(const e of raw)if(!e.rid&&e.rrule&&e.uid)masters[e.uid]=e;
    for(const e of raw){if(!e.rid)continue;const m=masters[e.uid];if(m)m.ex.push(e.rid);if(e.uid)e.uid=e.uid+"#"+e.rid.v;delete e.rrule} /* an edited single occurrence: hidden in the series, imported on its own */
    const {out,skipped}=icsToEvents(raw);
    const have=new Set([...Object.values(events),...Object.values(tasks)].map(e=>e.uid).filter(Boolean)),haveKey=new Set(Object.values(events).map(e=>`${e.title}|${e.date}|${e.start||""}`));
    const fresh=out.filter(e=>!(e.uid&&have.has(e.uid))&&!haveKey.has(`${e.title}|${e.date}|${e.start||""}`));
    const T=todayK(),past=fresh.filter(e=>(e.repeat==="none"?(e.endDate||e.date):(e.until||"9999"))<addDays(T,-365)).length;
    $("impRes").innerHTML=`<div class="impsum">Βρέθηκαν <b>${out.length}</b> events στο «${esc(f.name)}».<br>Νέα για εισαγωγή: <b>${fresh.length}</b>${out.length-fresh.length?` · ήδη υπάρχουν: ${out.length-fresh.length}`:""}${skipped.cancel?` · ακυρωμένα (παραλείπονται): ${skipped.cancel}`:""}${skipped.unsup?`<br>${skipped.unsup} επαναλαμβανόμενα με σύνθετο κανόνα μπαίνουν ως μία φορά.`:""}</div>
    ${fresh.length?`<div class="fgrp"><span class="fieldlbl">Να μπουν ως</span><span class="impas"><label class="impr"><input type="radio" name="impAs" value="ev" checked> Events</label><label class="impr"><input type="radio" name="impAs" value="task"> Εργασίες (π.χ. To do, Planned, Διάβασε)</label></span></div>
    <div id="impTaskOpts" class="impopts" hidden>
      <div class="fgrp"><span class="fieldlbl">Χρονικό πλαίσιο</span><select id="impWin">${WINS.map(([w,l])=>`<option value="${w}">${l}</option>`).join("")}</select></div>
      <label class="chk"><input type="checkbox" id="impDue" checked> Η ημερομηνία του iCloud γίνεται προθεσμία (π.χ. Planned)</label>
      <div class="fgrp"><span class="fieldlbl">Όσα έχουν περασμένη ημερομηνία</span><select id="impPast"><option value="nodue">Μπαίνουν χωρίς προθεσμία, στο χρονικό πλαίσιο</option><option value="skip">Παραλείπονται</option><option value="keep">Μπαίνουν ως εκπρόθεσμα</option></select></div>
      <label class="chk"><input type="checkbox" id="impMixed"> Όσα έχουν ώρα μπαίνουν ως events (π.χ. για το «Alert»)</label>
      <p class="kbd">Τα επαναλαμβανόμενα μπαίνουν πάντα ως events, γιατί οι εργασίες δεν επαναλαμβάνονται. Με «Ολοκληρωμένα» μπαίνουν ως ήδη τελειωμένες εργασίες, στη μέρα τους.</p>
    </div>
    <div class="fgrp"><span class="fieldlbl">Σε ποιο ημερολόγιο να μπουν</span>${catPicker("__none")}</div>
    <label class="chk"><input type="checkbox" id="impDone"> Σήμανση όλων ως ολοκληρωμένα (π.χ. για το παλιό ημερολόγιο «Done»)</label>
    <label class="chk"><input type="checkbox" id="impImp"> Σήμανση όλων ως σημαντικά ❗ (κόκκινα, π.χ. για το παλιό «Alert»)</label>
    ${past?`<label class="chk"><input type="checkbox" id="impOld"> Να μπουν και τα ${past} παλιά (πάνω από 1 χρόνο πριν)</label>`:""}
    <div class="actions"><button type="button" class="btn primary" id="impGo">Εισαγωγή ${fresh.length}</button></div>`:""}`;
    if(!fresh.length)return;
    M.querySelectorAll("input[name=impAs]").forEach(r=>r.onchange=()=>{$("impTaskOpts").hidden=M.querySelector("input[name=impAs]:checked").value!=="task"});
    $("impGo").onclick=async()=>{
      const ck=M.querySelector('input[name=cat]:checked');if(!ck){toast("Διάλεξε πρώτα σε ποιο ημερολόγιο να μπουν");return}
      const cat=ck.value||"",mkDone=$("impDone").checked,mkImp=$("impImp").checked;const old=$("impOld")?$("impOld").checked:true;
      const asTask=M.querySelector("input[name=impAs]:checked").value==="task";
      const list=fresh.filter(e=>old||(e.repeat==="none"?(e.endDate||e.date):(e.until||"9999"))>=addDays(T,-365));
      $("impGo").disabled=true;let n=0,nt=0,ns=0,nd=0;const ids=[],tids=[];const seenT=new Set(Object.values(tasks).filter(t=>!t.done).map(t=>(t.title||"").trim().toLowerCase()));
      const win=asTask?$("impWin").value:"",useDue=asTask&&$("impDue").checked,pastMode=asTask?$("impPast").value:"",mixed=asTask&&$("impMixed").checked;
      for(const e0 of list){
        const e={...e0};const imp=mkImp;
        const toTask=asTask&&e.repeat==="none"&&!(mixed&&e.start);
        if(toTask){
          const tkey=(e.title||"").trim().toLowerCase();if(!mkDone){if(seenT.has(tkey)){nd++;continue}seenT.add(tkey)}
          const d=e.date||"";const t={title:(e.title||"(χωρίς τίτλο)").replace(/\s*\*+\s*$/,"")||"(χωρίς τίτλο)",win,cat,note:e.note||"",done:!!mkDone,doneDate:mkDone?(d||T):"",created:Date.now(),...(e.uid?{uid:e.uid}:{}),...(imp?{imp:true,impBy:"import"}:{})};
          if(!mkDone&&d&&useDue){if(d>=T||pastMode==="keep")t.due=d;else if(pastMode==="skip"){ns++;continue}}
          else if(!mkDone&&d&&d<T&&pastMode==="skip"){ns++;continue}
          const id=newId("t");tids.push(id);put("tasks",id,t,tasks);nt++;
        }else{const id=newId("e");ids.push(id);put("events",id,{...e,cat,...(mkDone?{done:true}:{}),...(imp?{imp:true,impBy:"import"}:{}),created:Date.now()},events);n++}
        if((n+nt)%40===0){$("impGo").textContent=`Αποθήκευση… ${n+nt}/${list.length}`;await new Promise(r=>setTimeout(r,250))}
      }
      close();toast(`Μπήκαν ${[nt?nt+" εργασίες":"",n?n+" events":""].filter(Boolean).join(" και ")||"0"}${ns?` · παραλείφθηκαν ${ns} περασμένα`:""}${nd?` · ${nd} διπλές εργασίες δεν μπήκαν`:""}`,()=>{ids.forEach(id=>del("events",id,events));tids.forEach(id=>del("tasks",id,tasks));toast("Η εισαγωγή αναιρέθηκε")});
    };
  };
}

async function exportIcs(){
  const name=`planner-${todayK()}.ics`,file=new File([icsText()],name,{type:"text/calendar"});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:"Planner"});bkDone();return}}catch(e){if(e.name==="AbortError")return}
  const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("Το αρχείο αποθηκεύτηκε");bkDone();
}

/* ---------- Drag to move (mouse: drag; touch: long press then drag) ---------- */
let drag=null,suppressClick=false,lastDrag=0;
document.addEventListener("touchmove",e=>{if(drag&&drag.active)e.preventDefault()},{passive:false});
V.addEventListener("pointerdown",e=>{
  const el=e.target.closest("[data-drag]");if(!el||e.button>0)return;
  const isT=String(el.dataset.ev||"").startsWith("task:");if(isT){const t=tasks[el.dataset.ev.slice(5)];if(!t||t.done||!el.closest(".tl"))return}
  const r=el.getBoundingClientRect();
  drag={el,x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,kind:el.dataset.drag,id:el.dataset.ev,occ:el.dataset.occ,day:el.dataset.day,active:false,pid:e.pointerId,touch:e.pointerType!=="mouse",isTask:isT};if(isT&&!drag.day)drag.day=drag.occ;
  if(drag.touch)drag.timer=setTimeout(()=>{if(drag){startDrag();navigator.vibrate&&navigator.vibrate(15)}},380);
});
function startDrag(){
  const d=drag;d.active=true;d.el.classList.add("dragging");
  const g=d.el.cloneNode(true);g.classList.remove("dragging");g.classList.add("ghost");const r=d.el.getBoundingClientRect();
  g.style.width=r.width+"px";g.style.height=r.height+"px";g.style.left=r.left+"px";g.style.top=r.top+"px";g.style.position="fixed";document.body.appendChild(g);d.ghost=g;
  d.tip=document.createElement("div");d.tip.className="droptip";document.body.appendChild(d.tip);
}
function dropTarget(x,y){
  const d=drag;d.ghost.style.display="none";d.tip.style.display="none";const t=document.elementFromPoint(x,y);d.ghost.style.display="";d.tip.style.display="";
  if(!t)return null;
  const col=t.closest("[data-col]");
  if(col&&(d.kind==="time"||d.isTask)){
    const r=col.getBoundingClientRect(),m=tlRange.start*60+(y-(d.kind==="time"?d.dy:0)-r.top)/PXM;
    const snap=Math.max(0,Math.min(1425,Math.round(m/15)*15));return{day:col.dataset.col,start:fromMin(snap)};
  }
  const z=t.closest("[data-drop]");return z?{day:z.dataset.drop,start:null}:null;
}
addEventListener("pointermove",e=>{
  const d=drag;if(!d||e.pointerId!==d.pid)return;
  if(!d.active){const mv=Math.hypot(e.clientX-d.x,e.clientY-d.y);if(d.touch){if(mv>10){clearTimeout(d.timer);drag=null}return}if(mv>6)startDrag();else return}
  e.preventDefault();
  d.ghost.style.left=(e.clientX-d.dx)+"px";d.ghost.style.top=(e.clientY-d.dy)+"px";
  const tg=dropTarget(e.clientX,e.clientY);d.target=tg;
  d.tip.style.left=(e.clientX+12)+"px";d.tip.style.top=(e.clientY+12)+"px";
  d.tip.textContent=tg?`${fmtShort(tg.day)}${tg.start?" · "+tg.start:""}`:"";d.tip.style.display=tg?"":"none";
},{passive:false});
const endDrag=e=>{
  const d=drag;if(!d||e.pointerId!==d.pid)return;clearTimeout(d.timer);drag=null;
  if(!d.active)return;
  d.ghost.remove();d.tip.remove();d.el.classList.remove("dragging");suppressClick=true;lastDrag=Date.now();setTimeout(()=>suppressClick=false,50);
  if(e.type==="pointerup"&&d.target){if(d.isTask)applyTaskDrop(d.id.slice(5),d.target);else applyMove(d.id,d.occ,diffDays(d.target.day,d.day),d.target.start)}else render();
};
addEventListener("pointerup",endDrag);addEventListener("pointercancel",endDrag);
function applyTaskDrop(tid,tg){const t=tasks[tid];if(!t)return render();const bak={...t};
  if(tg.start){const ev={title:t.title,date:tg.day,endDate:"",start:tg.start,end:fromMin(Math.min(toMin(tg.start)+DUR,1439)),note:t.note||"",location:"",address:"",lat:null,lon:null,url:"",alert1:-1,alert2:-1,cat:t.cat||"",hex:"",repeat:"none",until:"",exdates:[],icon:t.icon||"",...(t.imp?{imp:true,impBy:"user"}:{}),created:Date.now()};
    const nid=newId("e");saveEvent(nid,ev);removeTask(tid);toast(`Έγινε event: ${fmtShort(tg.day)} ${tg.start}`,()=>{removeEvent(nid);saveTask(tid,bak)});return}
  if(tg.day===(t.due||""))return render();
  saveTask(tid,{...t,due:tg.day});toast(`Η προθεσμία έγινε ${fmtShort(tg.day)}`,()=>saveTask(tid,bak))}
function applyMove(id,occ,shift,newStart){
  const ev=events[id];if(!ev)return render();
  let start=ev.start,end=ev.end;
  if(newStart&&ev.start){const dur=ev.end?toMin(ev.end)-toMin(ev.start):DUR;const s=toMin(newStart);start=newStart;end=ev.end?fromMin(Math.min(s+Math.max(dur,5),1439)):""}
  if(!shift&&start===ev.start)return render();
  const bak={...ev};
  const moved=(base)=>({...base,date:addDays(base.date,shift),endDate:base.endDate?addDays(base.endDate,shift):"",start,end,updated:Date.now()});
  if(!isSeries(ev)){saveEvent(id,moved(ev));toast(`Μετακινήθηκε στις ${fmtShort(addDays(ev.date,shift))}${start?" "+start:""}`,()=>saveEvent(id,bak));return}
  dlg("Μετακίνηση επαναλαμβανόμενου","",`<p>Το «${esc(ev.title)}» επαναλαμβάνεται. Τι να μετακινηθεί;</p><div class="actions"><button class="btn" data-close>Άκυρο</button><button class="btn" id="mvOne">Μόνο αυτή τη φορά</button><button class="btn primary" id="mvAll">Όλη η σειρά</button></div>`);
  $("mvOne").onclick=()=>{saveEvent(id,{...ev,exdates:[...new Set([...(ev.exdates||[]),occ])]});const one={...ev,date:occ,endDate:ev.endDate?addDays(occ,spanOf(ev)):"",repeat:"none",until:"",exdates:[]};saveEvent(newId("e"),moved(one));close();toast("Μετακινήθηκε μόνο αυτή τη φορά")};
  $("mvAll").onclick=()=>{saveEvent(id,{...moved(ev),exdates:(ev.exdates||[]).map(x=>addDays(x,shift)),until:ev.until?addDays(ev.until,shift):""});close();toast("Μετακινήθηκε όλη η σειρά",()=>saveEvent(id,bak))};
}

/* ---------- Clicks in the views ---------- */
V.addEventListener("click",e=>{
  if(suppressClick){e.stopPropagation();return}
  if(e.target.closest("[data-task]"))return;
  const mini=e.target.closest("[data-mini]");if(mini){cur=mini.dataset.mini;render();return}
  const mb=e.target.closest("[data-month]");if(mb){cur=mb.dataset.month;view="month";render();scrollTo(0,0);return}
  const evb=e.target.closest("[data-ev]");if(evb){openEdit(evb.dataset.ev,evb.dataset.occ);return}
  const col=e.target.closest("[data-col]");
  if(col&&e.target===col){
    const r=col.getBoundingClientRect(),m=tlRange.start*60+(e.clientY-r.top)/PXM,s=Math.max(0,Math.min(1410,Math.floor(m/30)*30));
    openEdit(null,col.dataset.col,{title:"",date:col.dataset.col,endDate:"",start:fromMin(s),end:fromMin(Math.min(s+DUR,1439)),note:"",location:"",address:"",lat:null,lon:null,url:"",alert1:-1,alert2:-1,cat:defCat(),hex:"",repeat:"none",until:""});
    setTimeout(()=>$("fTitle")&&$("fTitle").focus(),40);return;
  }
  const am=e.target.closest("[data-admore]");if(am){adOpen=am.dataset.admore==="1";tlKey="";render();return}
  const ad=e.target.closest("[data-allday]");if(ad&&e.target===ad){openEdit(null,ad.dataset.allday);return}
  const aj=e.target.closest("[data-agjump]");if(aj){const k=aj.dataset.agjump;const el=[...V.querySelectorAll("[data-agk]")].find(x=>x.dataset.agk===k||(x.dataset.agto&&x.dataset.agk<=k&&k<=x.dataset.agto));if(el){const y=el.getBoundingClientRect().top+scrollY-(isPhone()?70:130);scrollTo({top:y,behavior:"smooth"})}return}
  const v2=e.target.closest("[data-view2]");if(v2){view=v2.dataset.view2;render();return}
  if(e.target.closest("[data-heat]")){heat=!heat;try{localStorage.setItem("planner-heat",heat?"1":"0")}catch(err){}render();return}
  const mm=e.target.closest("[data-mmode]");if(mm){mmode=mm.dataset.mmode;try{localStorage.setItem("planner-mmode",mmode)}catch(err){}render();return}
  const pk=e.target.closest("[data-pick]");if(pk){if(selDay===pk.dataset.pick&&e.detail>1){cur=selDay;view="day";render();scrollTo(0,0);return}selDay=pk.dataset.pick;render();const dp=V.querySelector(".dpanel");if(dp&&isPhone())dp.scrollIntoView({behavior:"smooth",block:"nearest"});return}
  const nd=e.target.closest("[data-newday]");if(nd){openEdit(null,nd.dataset.newday);return}
  const mc=e.target.closest("div[data-goday][data-drop][role=button]");
  if(mc&&!e.target.closest(".num,.more")){const k=mc.dataset.goday;clearTimeout(cellT);
    if(e.detail>1){cur=k;view="day";render();scrollTo(0,0);return}
    cellT=setTimeout(()=>{openEdit(null,k);setTimeout(()=>$("fTitle")&&$("fTitle").focus(),40)},260);return}
  const gd=e.target.closest("[data-goday]");if(gd){clearTimeout(cellT);cur=gd.dataset.goday;view="day";render();scrollTo(0,0)}
});
let cellT=null;
V.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-pick]")){e.preventDefault();selDay=e.target.dataset.pick;render();return}if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-goday][role=button]")){e.preventDefault();cur=e.target.dataset.goday;view="day";render()}});
M.addEventListener("click",e=>{
  if(e.target.matches("[data-close]")||e.target.matches("[data-scrim]"))return close();
  const b=e.target.closest("[data-ev]");if(b)openEdit(b.dataset.ev,b.dataset.occ);
});

/* ---------- Navigation & shortcuts ---------- */
document.querySelectorAll("#seg button,.tb-seg button").forEach(b=>b.onclick=()=>{view=b.dataset.view;render();scrollTo(0,0)});
$("todayBtn2").onclick=()=>{cur=todayK();selDay=todayK();render();scrollTo(0,0)};
$("addBtn2").onclick=()=>openEdit(null,view==="month"&&curMode()==="list"&&selDay?selDay:(view==="day"?cur:undefined));
$("mmodeBtn").onclick=e=>{e.stopPropagation();const m=$("mmodeMenu"),o=m.hidden;
  m.innerHTML=MMODES.map(([id,lb,ic])=>`<button data-mmode2="${id}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${ic}</svg>${lb}${id===curMode()?'<span class="ck">✓</span>':""}</button>`).join("");
  m.hidden=!o;$("mmodeBtn").setAttribute("aria-expanded",o)};
$("mmodeMenu").onclick=e=>{const b=e.target.closest("[data-mmode2]");if(!b)return;mmode=b.dataset.mmode2;try{localStorage.setItem("planner-mmode",mmode)}catch(err){}render()};
document.addEventListener("click",e=>{if(!e.target.closest(".mm-wrap"))$("mmodeMenu").hidden=true});
function openPicker(){
  let y=+cur.slice(0,4);const cm=+cur.slice(5,7)-1,T=todayK();
  const draw=()=>{$("pk").innerHTML=`<div class="yr"><button class="btn icon" data-py="-1" aria-label="Προηγούμενο έτος">‹</button><b>${y}</b><button class="btn icon" data-py="1" aria-label="Επόμενο έτος">›</button></div><div class="mg">${MONTHS.map((n,i)=>`<button data-pm="${i}" class="${y===+cur.slice(0,4)&&i===cm?"on":""}${y===+T.slice(0,4)&&i===+T.slice(5,7)-1?" now":""}">${MONTHS_SH[i]}</button>`).join("")}</div><div class="actions"><button class="btn" data-pyear>Όλο το ${y}</button><button class="btn" data-close>Κλείσιμο</button></div>`};
  dlg("Μετάβαση σε","",`<div class="picker" id="pk"></div>`);draw();
  $("pk").onclick=e=>{const py=e.target.closest("[data-py]");if(py){y+=+py.dataset.py;draw();return}
    const pm=e.target.closest("[data-pm]");if(pm){cur=key(y,+pm.dataset.pm,1);selDay=null;if(view!=="month"&&view!=="week"&&view!=="day")view="month";if(view==="week"||view==="day")cur=key(y,+pm.dataset.pm,1);close();render();scrollTo(0,0);return}
    if(e.target.closest("[data-pyear]")){cur=key(y,0,1);view="year";close();render();scrollTo(0,0)}};
}
$("title").onclick=openPicker;$("title").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openPicker()}};
function step(n){
  const d=parse(cur);
  if(view==="year")cur=key(d.getFullYear()+n,d.getMonth(),1);
  else if(view==="quarter"){d.setDate(1);d.setMonth(Math.floor(d.getMonth()/3)*3+3*n);cur=kOf(d)}
  else if(view==="month"){d.setDate(1);d.setMonth(d.getMonth()+n);cur=kOf(d)}
  else if(view==="week")cur=addDays(cur,7*n);
  else if(view==="day")cur=addDays(cur,n);
  else{agendaDays=60;cur=todayK()}
  render();
}
$("prev").onclick=()=>{V.dataset.slide="prev";step(-1)};$("next").onclick=()=>{V.dataset.slide="next";step(1)};
/* Swipe left/right to move between periods (phone and tablet) */
{let sx=0,sy=0,st=0,ok=false;
 V.addEventListener("touchstart",e=>{if(e.touches.length!==1){ok=false;return}const t=e.touches[0];sx=t.clientX;sy=t.clientY;st=Date.now();ok=!e.target.closest(".tl-scroll")||view!=="week"||isPhone()},{passive:true});
 V.addEventListener("touchend",e=>{if(!ok||drag||Date.now()-lastDrag<800||view==="agenda")return;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
   if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6&&Date.now()-st<700){V.dataset.slide=dx<0?"next":"prev";step(dx<0?1:-1)}},{passive:true});
}
/* Phone turned sideways: show the whole week; back to the previous view when upright */
{const mq=matchMedia("(orientation: landscape) and (max-height: 520px)");let before=null;
 const onO=()=>{if(mq.matches&&view!=="week"&&view!=="year"){before=view;view="week";render()}else if(!mq.matches&&before){view=before;before=null;render()}};
 mq.addEventListener?mq.addEventListener("change",onO):mq.addListener(onO);}
$("todayBtn").onclick=()=>{cur=todayK();render()};
$("addBtn").onclick=()=>openEdit(null);
$("menuBtn").onclick=e=>{e.stopPropagation();const m=$("menu");m.hidden=!m.hidden;$("menuBtn").setAttribute("aria-expanded",!m.hidden)};
document.addEventListener("click",e=>{if(!e.target.closest(".menu-wrap"))$("menu").hidden=true});
const menuAct=(id,fn)=>$(id).onclick=()=>{$("menu").hidden=true;fn()};
menuAct("mTheme",()=>{const cur=document.documentElement.dataset.theme||"light";setTimeout(()=>{{const lg=document.createElement("div");lg.className="fgrp";lg.style.marginTop="12px";lg.innerHTML=`<span class="fieldlbl">Γλώσσα / Language</span><select id="langSel"><option value="el">Ελληνικά</option><option value="en">English</option></select>`;const a0=M.querySelector(".actions");a0.parentNode.insertBefore(lg,a0);$("langSel").value=window.PLANNER_LANG==="en"?"en":"el";$("langSel").onchange=e=>{try{localStorage.setItem("planner-lang",e.target.value)}catch(err){}location.reload()}}const box=document.createElement("label");box.className="chk";box.style.marginTop="12px";box.innerHTML=`<input type="checkbox" id="wxChk" ${wxOn()?"checked":""}> Καιρός Πάτρας δίπλα στις μέρες (Open-Meteo, στέλνει μόνο τις συντεταγμένες της Πάτρας)`;const a=M.querySelector(".actions");a.parentNode.insertBefore(box,a);const hb=document.createElement("div");hb.className="fgrp";hb.style.marginTop="10px";hb.innerHTML=`<span class="fieldlbl">Αργίες στον Μήνα και την Εβδομάδα</span><select id="holSel"><option value="name">Το όνομα της αργίας (π.χ. Χριστούγεννα)</option><option value="word">Μόνο η λέξη «Αργία»</option><option value="none">Τίποτα (μόνο το πράσινο κυκλάκι)</option></select>`;a.parentNode.insertBefore(hb,a);$("holSel").value=holMode();$("holSel").onchange=e=>{try{localStorage.setItem("planner-hol",e.target.value)}catch(err){}render()};const db=document.createElement("label");db.className="chk";db.style.marginTop="8px";db.innerHTML=`<input type="checkbox" id="doneChk" ${doneOn()?"checked":""}> Ολοκληρωμένες εργασίες στο ημερολόγιο (πράσινες, στη μέρα που έγιναν)`;a.parentNode.insertBefore(db,a);$("doneChk").onchange=e=>{try{localStorage.setItem("planner-donetasks",e.target.checked?"1":"0")}catch(err){}render()};const wb=document.createElement("label");wb.className="chk";wb.style.marginTop="8px";wb.innerHTML=`<input type="checkbox" id="wkChk" ${wkOn()?"checked":""}> Αριθμοί εβδομάδων στον Μήνα`;a.parentNode.insertBefore(wb,a);$("wkChk").onchange=e=>{try{localStorage.setItem("planner-wkn",e.target.checked?"1":"0")}catch(err){}render()};$("wxChk").onchange=e=>{try{localStorage.setItem("planner-wx",e.target.checked?"1":"0")}catch(err){}if(e.target.checked)wxLoad();render()}},0);
  dlg("Εμφάνιση","",`<div class="cats">${[["light","Ανοιχτή"],["dark","Σκούρη"],["auto","Όπως η συσκευή"]].map(([v,l])=>`<input type="radio" name="th" id="th_${v}" value="${v}" ${v===cur?"checked":""}><label for="th_${v}" style="--c:var(--accent)">${l}</label>`).join("")}</div><div class="actions"><button class="btn" data-close>Κλείσιμο</button></div>`);
  M.querySelectorAll('input[name=th]').forEach(r=>r.onchange=()=>{document.documentElement.dataset.theme=r.value;try{localStorage.setItem("planner-theme",r.value)}catch(e){}});});
menuAct("mCats",openCats);menuAct("mNotif",openNotif);menuAct("mExport",exportIcs);menuAct("mImport",openImport);menuAct("mPass",openPass);menuAct("m2fa",open2fa);
menuAct("mPrint",()=>setTimeout(()=>window.print(),50));
menuAct("mLogout",()=>signOut(auth));
menuAct("mKeys",()=>dlg("Συντομεύσεις πληκτρολογίου","",`<p class="kbd" style="font-size:.95rem;line-height:1.9;color:var(--ink)"><b>Τ</b> ή <b>T</b> σήμερα · <b>←</b> <b>→</b> προηγούμενο/επόμενο · <b>N</b> νέο event · <b>/</b> αναζήτηση<br><b>Y</b> έτος · <b>M</b> μήνας · <b>W</b> εβδομάδα · <b>D</b> ημέρα · <b>L</b> λίστα · <b>Esc</b> κλείσιμο</p><div class="actions"><button class="btn" data-close>Κλείσιμο</button></div>`));
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){if(M.innerHTML)close();$("menu").hidden=true;return}
  if(!uid||M.innerHTML||e.metaKey||e.ctrlKey||e.altKey||/input|textarea|select/i.test(document.activeElement.tagName))return;
  const k=e.key.toLowerCase(),map={y:"year",q:"quarter",m:"month",w:"week",d:"day",l:"agenda",e:"tasks"};
  if(map[k]){view=map[k];render()}
  else if(k==="t"||k==="τ"){cur=todayK();render()}
  else if(e.key==="ArrowLeft")step(-1);
  else if(e.key==="ArrowRight")step(1);
  else if(k==="n"||k==="ν"){e.preventDefault();openEdit(null)}
  else if(k==="/"){e.preventDefault();$("searchBtn").click()}
});
// refresh "today" after midnight / when coming back to the app
let lastToday=todayK();
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&todayK()!==lastToday){lastToday=todayK();render()}});

/* ---------- v13.8: hover card with the full title (mouse only) ---------- */
{const tip=document.createElement("div");tip.id="evtip";tip.hidden=true;document.body.appendChild(tip);let tt=null,cur0=null;
 const hide=()=>{clearTimeout(tt);tip.hidden=true;cur0=null};
 document.addEventListener("pointerover",e=>{if(e.pointerType!=="mouse")return;const el=e.target.closest("[data-tip]");if(el===cur0)return;hide();if(!el||drag)return;cur0=el;
  tt=setTimeout(()=>{const t=el.dataset.tip;if(!t)return;tip.innerHTML=t.split("\n").map((l,i)=>i?`<span>${esc(l)}</span>`:`<b>${esc(l)}</b>`).join("");tip.hidden=false;
   const r=el.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight;let x=r.left,y=r.bottom+6;if(x+tw>innerWidth-8)x=innerWidth-8-tw;if(y+th>innerHeight-8)y=r.top-6-th;tip.style.left=Math.max(8,x)+"px";tip.style.top=Math.max(8,y)+"px"},450)});
 document.addEventListener("pointerdown",hide,true);addEventListener("scroll",hide,true);addEventListener("blur",hide)}
/* ---------- v13.8: monthly backup reminder (per device; computers only) ---------- */
function bkMonth(){return todayK().slice(0,7)}
function bkDone(){try{localStorage.setItem("planner-backup",bkMonth())}catch(e){}const b=document.getElementById("bkbar");if(b)b.remove()}
function bkCheck(){try{if(matchMedia("(pointer:coarse)").matches||innerWidth<900)return;if(document.getElementById("bkbar"))return;
  const last=localStorage.getItem("planner-backup")||"",snooze=+localStorage.getItem("planner-backup-snooze")||0;
  if(last===bkMonth()||Date.now()<snooze)return;if(!Object.keys(events).length)return;
  const b=document.createElement("div");b.id="bkbar";b.setAttribute("role","status");
  b.innerHTML=`<span>💾 Ώρα για το μηνιαίο αντίγραφο ασφαλείας.</span><button class="btn primary" data-bk="go">Εξαγωγή τώρα</button><button class="btn" data-bk="later">Αργότερα</button>`;
  b.onclick=ev=>{const a=ev.target.closest("[data-bk]");if(!a)return;if(a.dataset.bk==="go")exportIcs();else{try{localStorage.setItem("planner-backup-snooze",String(Date.now()+3*864e5))}catch(e){}b.remove()}};
  document.body.appendChild(b)}catch(e){}}
setTimeout(bkCheck,4000);setInterval(bkCheck,6*36e5);
