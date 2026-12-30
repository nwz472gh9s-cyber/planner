/* Planner – English UI layer. Loaded before app.js. Only active when localStorage planner-lang = "en".
   Translates UI text in the page (text nodes + placeholder/title/aria-label). User data (titles, calendar names) stays as written. */
(function(){
var LANG="el";try{LANG=localStorage.getItem("planner-lang")||"el"}catch(e){}
window.PLANNER_LANG=LANG;
if(LANG!=="en")return;
document.documentElement.lang="en";
var D={
// ---------- top bar / views ----------
"Έτος":"Year","Τρίμηνο":"Quarter","Μήνας":"Month","Εβδομάδα":"Week","Ημέρα":"Day","Λίστα":"List","Εργασίες":"Tasks","Σήμερα":"Today","Αύριο":"Tomorrow","Χθες":"Yesterday",
"+ Νέο":"+ New","Νέο":"New","Συγχρονισμένο":"Synced","Αποστολή αλλαγών…":"Sending changes…","Εκτός σύνδεσης":"Offline","Φόρτωση…":"Loading…","Μενού":"Menu","Αναζήτηση":"Search","αναζήτηση":"search",
"Αναζήτηση σε τίτλους, σημειώσεις, τοποθεσίες, ημερολόγια…":"Search titles, notes, places, calendars…","Προβολές":"Views","Προβολή":"View",
"Προηγούμενο":"Previous","Επόμενο":"Next","Προηγούμενο έτος":"Previous year","Επόμενο έτος":"Next year","Προηγούμενος μήνας":"Previous month","Επόμενος μήνας":"Next month",
"Εμφάνιση/απόκρυψη πλευρικής στήλης":"Show/hide sidebar","Εμφάνιση/απόκρυψη":"Show/hide","Πλευρική στήλη":"Sidebar","Τρόπος προβολής μήνα":"Month display mode","Στοιχεία":"Details","Λεπτομέρειες":"Details",
"Επιλογή μήνα":"Choose month","Μετάβαση":"Go","Μετάβαση σε":"Go to","Μικρό ημερολόγιο":"Mini calendar","Πόσο γεμάτη είναι κάθε μέρα":"How full each day is","λίγα":"few","πολλά":"many",
"Τι δείχνει η στήλη":"What the sidebar shows","Στη στήλη, στην προβολή ":"In the sidebar, in the view ","Κάθε προβολή θυμάται τις δικές της επιλογές. Το κουμπί πάνω αριστερά κρύβει όλη τη στήλη.":"Each view remembers its own choices. The top-left button hides the whole sidebar.","Ιαν":"Jan","Φεβ":"Feb","Μαρ":"Mar","Απρ":"Apr","Μαΐ":"May","Ιουν":"Jun","Ιουλ":"Jul","Αυγ":"Aug","Σεπ":"Sep","Οκτ":"Oct","Νοε":"Nov","Δεκ":"Dec","Ειδικά χρώματα":"Special colours","❗ Σημαντικά":"❗ Important","✓ Ολοκληρωμένα":"✓ Done","↺ Αρχικό κόκκινο":"↺ Original red","❗ Σημαντικό (μόνο αυτή)":"❗ Important (this one)","Σημαντικό (μόνο αυτή)":"Important (this one)","Γράψε την ώρα σαν 17:15":"Type the time like 17:15","Η ώρα δεν είναι σωστή. Γράψε τη σαν 17:15 (ή 1715).":"The time is not valid. Type it like 17:15 (or 1715).","Ώρα έναρξης":"Start time","Ώρα λήξης":"End time","Δείξε περισσότερες μέρες":"Show more days","Ημέρα ›":"Day ›","Όλες ›":"All ›","Εβδ.":"Wk","ΕΒΔ":"WK","Εργ.":"Tasks","Ολοήμ.":"All day","Λιγότερα":"Show less","Καμία ανοιχτή εργασία. 👏":"No open tasks. 👏","💾 Ώρα για το μηνιαίο αντίγραφο ασφαλείας.":"💾 Time for the monthly backup.","Εξαγωγή τώρα":"Export now","Επιλογή εικονιδίου":"Choose icon","Πού;":"Where?","Περισσότερα":"More","εικονίδιο, διεύθυνση, link, χρώμα":"icon, address, link, colour","Εργασίες: ":"Tasks: "," ανοιχτές":" open","Αναζήτηση εικονιδίου, π.χ. αυτοκίνητο":"Search icons, e.g. car","Αναζήτηση εικονιδίου":"Search icons","Εικονίδιο":"Icon","Προθεσμία":"Deadline","χωρίς ώρα = όλη μέρα":"no time = all day","Κόκκινη, πρώτη στα «Άμεσα»":"Red, first in «Now»","Σημαντική":"Important","έως":"to","+ Δεύτερη":"+ Second","Διεύθυνση":"Address","Σύνδεσμος":"Link","Χρώμα":"Colour","Δικό του χρώμα":"Its own colour","Γράψε και διάλεξε από τη λίστα":"Type and pick from the list","Χρώμα μόνο για αυτό το event":"Colour for this event only","Ίδιο με το ημερολόγιο":"Same as the calendar","↺ Ίδιο με το ημερολόγιο":"↺ Same as the calendar","1 ώρα":"1 hour","2 ώρες":"2 hours","Λήγει άλλη μέρα":"Ends on another day","Για ένα event που κρατάει συνεχόμενες μέρες, π.χ. συνέδριο ή άδεια":"For an event that lasts several days in a row, e.g. a conference or leave","30′":"30′","Τι σημαίνει":"What this means","Μία μέρα":"One day","Διάλεξε μέρα":"Pick a day","Μόνο για αυτή τη φορά":"Only this time","Σημαντικό (σειρά)":"Important (series)","ολοήμ.":"all day","Ολοήμερο":"All day",
// ---------- menu ----------
"Ημερολόγια και χρώματα":"Calendars and colours","Ειδοποιήσεις":"Notifications","Εμφάνιση":"Appearance","Εισαγωγή από .ics":"Import from .ics","Εξαγωγή όλων σε .ics":"Export all to .ics",
"Εκτύπωση αυτής της προβολής":"Print this view","Συντομεύσεις πληκτρολογίου":"Keyboard shortcuts","Αλλαγή κωδικού":"Change password","Ασφάλεια σύνδεσης (2FA)":"Sign-in security (2FA)","Αποσύνδεση":"Sign out",
// ---------- login ----------
"Σύνδεση με τον λογαριασμό σου.":"Sign in to your account.","Κωδικός":"Password","Σύνδεση":"Sign in","Ξέχασα τον κωδικό":"Forgot password","6ψήφιος κωδικός (2FA)":"6-digit code (2FA)","6ψήφιος κωδικός":"6-digit code",
"6ψήφιος κωδικός από την εφαρμογή":"6-digit code from the app","Γράψε και τον 6ψήφιο κωδικό από την εφαρμογή.":"Also enter the 6-digit code from the app.","Γράψε και τον 6ψήφιο κωδικό.":"Also enter the 6-digit code.",
// ---------- sidebar ----------
"Ημερολόγιο":"Calendar","Ημερολόγια":"Calendars","Επεξεργασία":"Edit","Όλα":"All","Νοσοκομείο":"Hospital","Προσωπικά":"Personal","❗ Μόνο σημαντικά":"❗ Important only","Μόνο σημαντικά":"Important only",
"Επόμενα":"Upcoming","Επόμενα events":"Upcoming events","⚙ Προσαρμογή στήλης":"⚙ Customise sidebar","Τίποτα άμεσο.":"Nothing urgent.","Νέα εργασία (Άμεσα)":"New task (Urgent)","Νέα εργασία… (Enter)":"New task… (Enter)",
"Σετ ημερολογίων":"Calendar sets","Σετ Νοσοκομείο":"Set Hospital","Σετ Προσωπικά":"Set Personal","Σετ Νοσοκομείο και Προσωπικά":"Set Hospital and Personal","Σετ: πάτα για αλλαγή":"Set: click to change",
"Νοσοκ.":"Hosp.","Προσ.":"Pers.","Νοσοκ.+Προσ.":"Hosp.+Pers.","Ν":"H","Π":"P","Ν+Π":"H+P","Χωρίς":"None","Χωρίς ημερολόγιο":"No calendar","Ημερολόγια…":"Calendars…",
"Ημερολόγια και σετ":"Calendars and sets","Τίποτα προγραμματισμένο.":"Nothing scheduled.",
// ---------- default calendars ----------

"Ολοκληρωμένα":"Completed",
// ---------- holidays ----------
"Αργία":"Holiday","Σαββατοκύριακο":"Weekend","Πρωτοχρονιά":"New Year's Day","Θεοφάνεια":"Epiphany","Καθαρά Δευτέρα":"Clean Monday","Μεγάλη Παρασκευή":"Good Friday","Κυριακή του Πάσχα":"Easter Sunday",
"Δευτέρα του Πάσχα":"Easter Monday","Πρωτομαγιά":"May Day","Αγίου Πνεύματος":"Whit Monday","Κοίμηση της Θεοτόκου":"Assumption of Mary","Επέτειος του «Όχι»":"Ochi Day","Χριστούγεννα":"Christmas",
"Σύναξη της Θεοτόκου":"Synaxis of the Theotokos","Εθνική εορτή (25η Μαρτίου)":"Independence Day (25 March)","25η Μαρτίου":"Independence Day",
"Συμπίπτει με τη Μεγάλη Εβδομάδα/Πάσχα· συνήθως μετατίθεται με υπουργική απόφαση.":"Falls in Holy Week/Easter; usually moved by ministerial decision.",
// ---------- event dialog ----------
"Νέο event":"New event","Επεξεργασία event":"Edit event","Τίτλος":"Title","π.χ. Εφημερία, ιατρείο, μάθημα":"e.g. on-call, clinic, lecture","Σηματάκι":"Icon","Από το ημερολόγιο":"From the calendar",
"↺ Από το ημερολόγιο":"↺ From the calendar","Διάλεξε σηματάκι":"Choose icon","Ημερομηνία":"Date","Έως (για πολλές μέρες)":"Until (multi-day)","Έναρξη":"Start","Λήξη":"End","Ώρα":"Time","Λεπτά":"Minutes",
"Έναρξη: ώρα":"Start: hour","Έναρξη: λεπτά":"Start: minutes","Λήξη: ώρα":"End: hour","Λήξη: λεπτά":"End: minutes","ηη/μμ/εεεε":"dd/mm/yyyy",
"🔔 Υπενθύμιση":"🔔 Reminder","Υπενθύμιση":"Reminder","Δεύτερη υπενθύμιση":"Second reminder","Καμία":"None","Τη στιγμή του event":"At time of event","5 λεπτά πριν":"5 minutes before","10 λεπτά πριν":"10 minutes before",
"15 λεπτά πριν":"15 minutes before","30 λεπτά πριν":"30 minutes before","1 ώρα πριν":"1 hour before","2 ώρες πριν":"2 hours before","1 μέρα πριν":"1 day before","2 μέρες πριν":"2 days before","1 εβδομάδα πριν":"1 week before",
"Δική μου μέρα και ώρα…":"Custom day and time…","Μέρες πριν":"Days before","μέρες πριν, στις {}":"days before, at {}","Δικό μου":"Custom",
"Στα ολοήμερα, «Τη στιγμή του event» σημαίνει 14:00 της ημέρας. Με «Δική μου» διαλέγεις εσύ μέρα και ώρα.":"For all-day items, “At time of event” means 14:00 on that day. “Custom” lets you choose the day and time.",
"Τοποθεσία":"Location","π.χ. Αίθουσα σεμιναρίων Παιδιατρικής":"e.g. Paediatrics seminar room","Επανάληψη":"Repeat","Μέχρι (προαιρετικό)":"Until (optional)","Σημειώσεις":"Notes","Σημείωση":"Note",
"Διεύθυνση, σύνδεσμος, χρώμα":"Address, link, colour","Διεύθυνση":"Address","Γράψε διεύθυνση και διάλεξε από τη λίστα":"Type an address and pick from the list","Σύνδεσμος (URL)":"Link (URL)",
"Άνοιγμα συνδέσμου":"Open link","Άνοιγμα σε Apple Χάρτες":"Open in Apple Maps","Άνοιγμα σε Google Maps":"Open in Google Maps","Χρώμα μόνο για αυτό το event":"Colour for this event only","Διάλεξε δικό σου χρώμα":"Pick your own colour",
"Δικό μου χρώμα":"Custom colour","Χρώμα ημερολογίου":"Calendar colour","Διαγραφή":"Delete","Αντίγραφο":"Duplicate","Άκυρο":"Cancel","Αποθήκευση":"Save","Αποθήκευση…":"Saving…","Κλείσιμο":"Close","κλείσιμο":"close",
"✓ Σήμανση ως ολοκληρωμένο":"✓ Mark as done","✓ Ολοκληρώθηκε · αναίρεση":"✓ Done · undo","Ολοκληρώθηκε ✓":"Done ✓","Ολοκληρώθηκε":"Done","❗ Σημαντικό":"❗ Important","❗ Σημαντικό · αναίρεση":"❗ Important · undo",
"❗ Σημαντικό (όλη η σειρά) · αναίρεση":"❗ Important (whole series) · undo",
"Το «Ολοκληρώθηκε» ισχύει μόνο για αυτή τη φορά. Μένει στο ημερολόγιό του, αλλάζει μόνο το χρώμα.":"“Done” applies to this occurrence only. It stays in its calendar; only the colour changes.",
"Γράψε έναν τίτλο.":"Enter a title.","Διάλεξε ώρα έναρξης ή τσέκαρε «Ολοήμερο».":"Choose a start time or tick “All day”.","Η λήξη είναι πριν την έναρξη. Διόρθωσε την ώρα λήξης.":"The end is before the start. Fix the end time.",
"Η ημερομηνία δεν είναι σωστή. Γράψε τη σαν ηη/μμ/εεεε, π.χ. 18/01/2027.":"The date is not valid. Use dd/mm/yyyy, e.g. 18/01/2027.",
"Η ημερομηνία «Έως» δεν είναι σωστή. Γράψε τη σαν ηη/μμ/εεεε ή άφησέ τη κενή.":"The “Until” date is not valid. Use dd/mm/yyyy or leave it empty.","Η ημερομηνία «Έως» είναι πριν την αρχή.":"The “Until” date is before the start.",
"Η ημερομηνία «Μέχρι» δεν είναι σωστή. Γράψε τη σαν ηη/μμ/εεεε ή άφησέ τη κενή.":"The “Until” date is not valid. Use dd/mm/yyyy or leave it empty.","Η ημερομηνία «Μέχρι» είναι πριν την αρχή της επανάληψης.":"The “Until” date is before the start of the series.",
"Δεν βρέθηκε στον χάρτη. Θα κρατηθεί όπως το έγραψες.":"Not found on the map. It will be kept as typed.","Ο σύνδεσμος δεν είναι σωστός.":"The link is not valid.",
"Μόνο αυτή τη φορά":"This occurrence only","Όλη η σειρά":"The whole series","Όλη τη σειρά":"The whole series","Αυτή και τις επόμενες":"This and following","Μετακίνηση επαναλαμβανόμενου":"Move recurring event",
"Αλλαγή σε:":"Change in:","Διαγραφή:":"Delete:","Πάτα για αλλαγή":"Click to change",
// repeat
"Ποτέ":"Never","Καμία επανάληψη":"No repeat","Κάθε μέρα":"Every day","Καθημερινές (Δε–Πα)":"Weekdays (Mon–Fri)","Κάθε {}":"Every {}","Ανά 2 εβδομάδες ({})":"Every 2 weeks ({})","Κάθε μήνα στις {}":"Monthly on day {}",
"Κάθε μήνα, {} {}":"Monthly, {} {}","Κάθε μήνα, τελευταία {}":"Monthly, last {}","Κάθε μήνα, τελευταίο {}":"Monthly, last {}","Κάθε χρόνο στις {} {}":"Yearly on {} {}","1η":"1st","2η":"2nd","3η":"3rd","4η":"4th","5η":"5th",
// toasts
"Αποθηκεύτηκε":"Saved","Αποθηκεύτηκε μόνο για αυτή τη φορά":"Saved for this occurrence only","Αποθηκεύτηκε σε όλη τη σειρά":"Saved to the whole series","Αναίρεση":"Undo","Διαγράφηκε":"Deleted",
"Διαγράφηκε αυτή η φορά":"This occurrence deleted","Διαγράφηκε όλη η σειρά":"Whole series deleted","Διαγράφηκαν οι επόμενες":"Following occurrences deleted","Προστέθηκε":"Added","Επανήλθαν":"Restored",
"Μετακινήθηκε μόνο αυτή τη φορά":"Moved this occurrence only","Μετακινήθηκε όλη η σειρά":"Whole series moved","Μετακινήθηκε στις {}":"Moved to {}","Η προθεσμία έγινε {}":"Deadline changed to {}",
"Σημειώθηκε ως σημαντικό ❗":"Marked important ❗","Όλη η σειρά σημειώθηκε ως σημαντική ❗":"Whole series marked important ❗","Δεν είναι πια σημαντικό":"No longer important","Αφαιρέθηκε το ❗":"❗ removed",
"Ξανά σε εκκρεμότητα":"Back to pending","Έγινε event και η εργασία έφυγε":"Turned into an event; the task was removed","Έγινε event: {}":"Event created: {}","Έγινε event: {} {}":"Event created: {} {}",
"Το αρχείο αποθηκεύτηκε":"File saved","Αποθηκεύεται αυτόματα":"Saves automatically","Η εισαγωγή αναιρέθηκε":"Import undone",
// ---------- day view ----------
"Εκκρεμότητες":"To-dos","Εκκρεμότητες · {}":"To-dos · {}","Νέα εκκρεμότητα":"New to-do","Αλλαγή εκκρεμότητας":"Edit to-do","Η εκκρεμότητα διαγράφηκε":"To-do deleted","Σημειώσεις ημέρας":"Day notes",
"Γράψε ό,τι θέλεις για αυτή τη μέρα…":"Write anything for this day…","Ό,τι δεν τσεκάρεις μεταφέρεται αυτόματα στη σημερινή μέρα.":"Anything left unticked moves to today automatically.",
"Ελεύθερη μέρα. Πάτα + για νέο event.":"Free day. Press + for a new event.","Νέο event αυτή τη μέρα":"New event on this day","Ελεύθερη μέρα · {}":"Free day · {}","Ελεύθερες μέρες · {}":"Free days · {}",
"Επόμενες 14 μέρες":"Next 14 days","+{} ακόμη":"+{} more","Όλο το {}":"All of {}","Ελεύθερο {}":"Free {}","ελεύθερο {}":"free {}",
// ---------- tasks ----------
"Εργασία":"Task","Νέα εργασία":"New task","Πότε":"When","Άμεσα":"Urgent","Εντός 1–3 ημερών":"Within 1–3 days","Αυτή την εβδομάδα":"This week","Αυτόν τον μήνα":"This month","Κάποια στιγμή":"Someday",
"Εκπρόθεσμες":"Overdue","Προθεσμία (προαιρετικά)":"Deadline (optional)","Ώρα (προαιρετικά: χωρίς ώρα = όλη μέρα)":"Time (optional: no time = all day)","Ώρα (προαιρετικά: χωρίς ώρα = όλη μέρα): ώρα":"Time: hour",
"Ώρα (προαιρετικά: χωρίς ώρα = όλη μέρα): λεπτά":"Time: minutes","❗ Σημαντική (κόκκινη, πρώτη στα «Άμεσα»)":"❗ Important (red, first under “Urgent”)","Κάνε την event":"Make it an event","Η εργασία αποθηκεύτηκε":"Task saved",
"Η εργασία διαγράφηκε":"Task deleted","Ανοιχτή":"Open","Ολοκληρωμένη εργασία":"Completed task","Εκκρεμότητα":"To-do","Διάλεξε ώρα και πάτα Αποθήκευση. Η εργασία θα φύγει από τις Εργασίες.":"Choose a time and press Save. The task will leave Tasks.",
"Από προεπιλογή έρχεται ειδοποίηση την ημέρα της προθεσμίας, στις 14:00. Χωρίς προθεσμία, μετράει από το τέλος του χρονικού πλαισίου («Κάποια στιγμή»: καμία). Διάλεξε «Καμία» για να μην έρχεται.":"By default a notification arrives on the deadline day at 14:00. Without a deadline it counts from the end of the time window (“Someday”: none). Choose “None” to turn it off.",
"Αφαίρεση του ❗":"Remove ❗","Να μείνουν σημαντικά":"Keep as important","Έμειναν σημαντικά":"Kept as important","▸ Ολοκληρωμένες τις τελευταίες 7 μέρες":"▸ Completed in the last 7 days","Ολοκληρωμένες τις τελευταίες 7 μέρες":"Completed in the last 7 days",
"{} Ολοκληρωμένες τις τελευταίες 7 μέρες":"{} Completed in the last 7 days","εκκρεμεί {} μέρες":"pending {} days","εκκρεμεί 1 μέρα":"pending 1 day","{} εκπρόθ.":"{} overdue","{} εκπρόθεσμες":"{} overdue","1 εκπρόθεσμη":"1 overdue",
"{} ανοιχτές εργασίες ·":"{} open tasks ·","1 ανοιχτή εργασία ·":"1 open task ·","Εργασίες · {}":"Tasks · {}","Δημιουργήθηκε {}":"Created {}","Δημιουργήθηκε {} · προθεσμία {}":"Created {} · deadline {}","έως {}":"until {}","από {}":"from {}","Από {}":"From {}",
"☐ {} εκκρεμ.":"☐ {} to-dos","☐ {} εκκρεμότητες: {}":"☐ {} to-dos: {}","☐ 1 εκκρεμότητα: {}":"☐ 1 to-do: {}","· {} εργασίες":"· {} tasks","· 1 εργασία":"· 1 task","· {} εργασίες ({} ολοκληρωμένα)":"· {} tasks ({} completed)",
"Εργασία · έως {}":"Task · due {}",
// ---------- calendars dialog ----------
"Το κουτάκι εμφανίζει ή κρύβει το ημερολόγιο σε όλες τις συσκευές σου. Πάτα το χρώμα ή το εικονίδιο για να τα αλλάξεις, και το «Νοσοκ./Προσ.» για το σετ στο οποίο ανήκει (ξανά πάτημα: «Νοσοκ.+Προσ.» = και στα δύο).":"The checkbox shows or hides the calendar on all your devices. Click the colour or icon to change them, and “Hosp./Pers.” for the set it belongs to (click again: “Hosp.+Pers.” = both).",
"+ Νέο ημερολόγιο":"+ New calendar","Νέο ημερολόγιο":"New calendar","Όνομα ημερολογίου":"Calendar name","Χωρίς όνομα":"Unnamed","Τα ημερολόγια αποθηκεύτηκαν":"Calendars saved","Εμφάνιση {}":"Show {}","Διαγραφή {}":"Delete {}",
"Αλλαγή χρώματος για {}":"Change colour for {}","Εικονίδιο για {}":"Icon for {}","{} ({} κρυμμένα)":"{} ({} hidden)","Μεταφορά όλων των events από ένα ημερολόγιο σε άλλο":"Move all events from one calendar to another","Μεταφορά":"Move",
"Μεταφέρθηκαν {} events":"{} events moved","Δεν υπάρχουν events σε αυτό το ημερολόγιο":"No events in this calendar","Το «{}» έχει {} event. Αν το διαγράψεις, θα μείνουν χωρίς ημερολόγιο.":"“{}” has {} events. If you delete it, they will have no calendar.",
"Άλλαξαν {} χρώματα. Δες τα και πάτα Αποθήκευση (ή Άκυρο).":"{} colours changed. Review and press Save (or Cancel).","Από":"From","Σε":"To",
// colours
"Κόκκινο":"Red","Πορτοκαλί":"Orange","Κεχριμπάρι":"Amber","Κίτρινο":"Yellow","Λαχανί":"Lime","Πράσινο":"Green","Τιρκουάζ":"Teal","Κυανό":"Cyan","Μπλε":"Blue","Λουλακί":"Indigo","Μωβ":"Purple","Ροζ":"Pink","Καφέ":"Brown","Γκρι":"Grey",
"{} πολύ ανοιχτό":"{} very light","{} ανοιχτό":"{} light","{} μεσαίο":"{} medium","{} σκούρο":"{} dark","{} πολύ σκούρο":"{} very dark",
// ---------- notifications ----------
"Οι ειδοποιήσεις που ορίζεις σε κάθε event έρχονται":"The notifications you set on each event arrive","και με κλειστή την εφαρμογή":"even with the app closed",
", σε κάθε συσκευή όπου τις ενεργοποιήσεις εδώ. Ενεργοποίησέ τις μία φορά σε κάθε συσκευή (iPhone, PC, λάπτοπ).":", on every device where you enable them here. Enable them once on each device (iPhone, PC, laptop).",
"Ενεργοποίηση":"Enable","Ενεργοποίηση…":"Enabling…","Απενεργοποίηση":"Disable","Δοκιμή ειδοποίησης":"Test notification","Οι ειδοποιήσεις ενεργοποιήθηκαν σε αυτή τη συσκευή":"Notifications enabled on this device",
"Απενεργοποιήθηκαν σε αυτή τη συσκευή":"Disabled on this device","Η δοκιμή θα έρθει σε 1–2 λεπτά. Μπορείς να κλείσεις την εφαρμογή.":"The test will arrive in 1–2 minutes. You can close the app.","Αν τη βλέπεις, όλα δουλεύουν.":"If you see it, everything works.",
"Αυτή η συσκευή ή ο browser δεν υποστηρίζει ειδοποιήσεις.":"This device or browser does not support notifications.","Δεν δόθηκε άδεια για ειδοποιήσεις.":"Notification permission was not granted.","Δεν ενεργοποιήθηκαν:":"Not enabled:",
"Τις έχεις μπλοκάρει για αυτή τη σελίδα. Άλλαξέ το από τις ρυθμίσεις του browser ή του iPhone (Ρυθμίσεις → Γνωστοποιήσεις → Planner).":"You have blocked them for this page. Change it in your browser or iPhone settings (Settings → Notifications → Planner).",
"Ενεργές σε αυτή τη συσκευή":"Active on this device","Ανενεργές σε αυτή τη συσκευή":"Inactive on this device",
// ---------- appearance ----------
"Θέμα":"Theme","Όπως η συσκευή":"Like the device","Φωτεινή":"Light","Σκούρη":"Dark","Αριθμοί εβδομάδων στον Μήνα":"Week numbers in Month","Αργίες στον Μήνα και την Εβδομάδα":"Holidays in Month and Week",
"Το όνομα της αργίας (π.χ. Χριστούγεννα)":"The holiday's name (e.g. Christmas)","Μόνο η λέξη «Αργία»":"Only the word “Holiday”","Τίποτα (μόνο το πράσινο κυκλάκι)":"Nothing (only the green dot)",
"Καιρός Πάτρας δίπλα στις μέρες (Open-Meteo, στέλνει μόνο τις συντεταγμένες της Πάτρας)":"Patras weather next to the days (Open-Meteo; sends only the coordinates of Patras)",
"Ολοκληρωμένες εργασίες στο ημερολόγιο (πράσινες, στη μέρα που έγιναν)":"Completed tasks in the calendar (green, on the day they were done)","Γλώσσα":"Language",
// ---------- import ----------
"Διάλεξε ένα αρχείο .ics από το Apple Calendar (iCloud), το Outlook ή το Google. Το αρχείο διαβάζεται μόνο εδώ, στη συσκευή σου, και τα events αποθηκεύονται στο δικό σου Firebase.":"Choose an .ics file from Apple Calendar (iCloud), Outlook or Google. The file is read only here, on your device, and the events are stored in your own Firebase.",
"Αναίρεση παλιάς εισαγωγής…":"Undo an earlier import…","Κάθε γραμμή είναι μία εισαγωγή. Σβήνει μόνο όσα μπήκαν τότε από .ics (με Αναίρεση μετά).":"Each row is one import. Deletes only what came in from .ics at that time (with Undo afterwards).",
"Δεν βρέθηκαν εισαγωγές.":"No imports found.","Σβήσιμο":"Delete","Σίγουρα; {} στοιχεία":"Sure? {} items","Σβήσιμο… {}/{}":"Deleting… {}/{}","Σβήστηκαν {} στοιχεία της εισαγωγής {}":"Deleted {} items from the {} import",
"Βρέθηκαν":"Found","Νέα για εισαγωγή:":"New to import:","Να μπουν ως":"Import as","Events":"Events","Διάλεξε πρώτα σε ποιο ημερολόγιο να μπουν":"First choose which calendar they go into","Εισαγωγή":"Import",
"Σήμανση όλων ως ολοκληρωμένα":"Mark all as completed","Μπήκαν {}":"Imported {}","events στο «{}».":"events into “{}”.","Δεν βρέθηκαν ημερολόγια με γνωστά ονόματα":"No calendars with known names found",
"Να μπουν και τα {} παλιά (πάνω από 1 χρόνο πριν)":"Also import the {} old ones (more than 1 year ago)","Αποθήκευση… {}/{}":"Saving… {}/{}",
// ---------- keys ----------
"σήμερα ·":"today ·","νέο event ·":"new event ·","ημέρα ·":"day ·","εβδομάδα ·":"week ·","μήνας ·":"month ·","έτος ·":"year ·","λίστα ·":"list ·","προηγούμενο/επόμενο ·":"previous/next ·",
// ---------- password / 2FA ----------
"Τωρινός κωδικός":"Current password","Νέος κωδικός":"New password","Νέος κωδικός ξανά":"New password again","Οι δύο νέοι κωδικοί δεν είναι ίδιοι.":"The two new passwords do not match.","Ο κωδικός άλλαξε":"Password changed",
"Αλλαγή":"Change","Για ασφάλεια γράψε πρώτα τον τωρινό κωδικό.":"For security, first enter your current password.","Γράψε τον κωδικό του planner για να ξεκινήσεις":"Enter your planner password to start","Κωδικός planner":"Planner password",
"Σε κάθε νέα σύνδεση θα ζητείται και ένας 6ψήφιος κωδικός από εφαρμογή στο κινητό σου (π.χ. Proton Pass).":"Every new sign-in will also ask for a 6-digit code from an app on your phone (e.g. Proton Pass).",
"Στο Proton Pass (ή άλλη εφαρμογή κωδικών): νέο στοιχείο → «2FA / TOTP» → σάρωσε τον κωδικό QR. Στο iPhone μπορείς και να πατήσεις τον σύνδεσμο.":"In Proton Pass (or another authenticator): new item → “2FA / TOTP” → scan the QR code. On iPhone you can also tap the link.",
"Ή γράψε χειροκίνητα το κλειδί:":"Or type the key manually:","Άνοιγμα στην εφαρμογή κωδικών (στο κινητό)":"Open in the authenticator app (on the phone)","Γράψε τον 6ψήφιο κωδικό που δείχνει τώρα η εφαρμογή:":"Enter the 6-digit code the app shows now:",
"Το κλειδί εμφανίζεται μόνο τώρα. Μην το στείλεις σε κανέναν και μην το βάλεις σε chat. Αν το αποθηκεύσεις στο Proton Pass, δεν κλειδώνεσαι έξω αν χάσεις το κινητό.":"The key is shown only now. Don't send it to anyone or paste it into a chat. If you save it in Proton Pass, you won't be locked out if you lose your phone.",
"Το 2FA είναι ενεργό.":"2FA is on.","Το 2FA ενεργοποιήθηκε ✓":"2FA enabled ✓","Το 2FA απενεργοποιήθηκε":"2FA disabled","Απενεργοποίηση 2FA":"Disable 2FA","Συνδεδεμένη εφαρμογή:":"Linked app:","Κινητό":"Phone",
", από {}. Σε κάθε νέα σύνδεση ζητείται ο 6ψήφιος κωδικός.":", since {}. Every new sign-in asks for the 6-digit code.","Συνέχεια":"Continue","Ασφάλεια":"Security","Λογαριασμός":"Account","Συσκευή":"Device",
// ---------- icon groups ----------
"Βασικά":"Basics","Ιατρικά":"Medical","Δουλειά & διδασκαλία":"Work & teaching","Χρόνος & οργάνωση":"Time & organisation","Χρήματα & διοικητικά":"Money & admin","Σπίτι & ελεύθερος χρόνος":"Home & leisure","Υγεία & ευεξία":"Health & wellbeing",
"Ταξίδια & μέρη":"Travel & places","Γιορτές & άλλα":"Celebrations & more",
// ---------- icons & misc ----------
"Έτος ή τρίμηνο":"Year or quarter","Όλη":"All","Επιλογή από ημερολόγιο":"Pick from calendar","Προσθήκη":"Add","Ευαγγελισμός / 25η Μαρτίου":"Annunciation / 25 March",
"❗ {} από όσα εισήχθησαν από το iCloud έγιναν σημαντικά λόγω του * στον τίτλο.":"❗ {} items imported from iCloud became important because of the * in the title.",

"Ανοιχτή":"Light","Γλώσσα / Language":"Language / Γλώσσα","Κάθε πόσες":"Every how many","Προσαρμοσμένη…":"Custom…","Κάθε":"Every",
"{} μέρες":"{} days","{} εβδομάδες":"{} weeks","{} μήνες":"{} months","{} χρόνια":"{} years","εβδομάδες":"weeks","μήνες":"months","χρόνια":"years","εβδομάδα":"week","μήνα":"month","χρόνο":"year",
"Ελληνικά":"Ελληνικά","English":"English",

"Ναι":"Yes","Όχι":"No","ή":"or","μέρα":"day","μέρες":"days","Αργότερα":"Later","Προσοχή":"Warning","Χωρίς τίτλο":"Untitled","(χωρίς τίτλο)":"(untitled)","(αντίγραφο)":"(copy)","Δεν βρέθηκε τίποτα για «{}».":"Nothing found for “{}”.",
"Δεν άλλαξε (":"Not changed (","Δεν έγινε (":"Failed (","Δεν αποθηκεύτηκε: {}":"Not saved: {}","Δεν διαγράφηκε: {}":"Not deleted: {}","Ημερολόγια ({} κρυμμένα)":"Calendars ({} hidden)","Εβδομάδα {}":"Week {}","ΕΒΔ {}":"WK {}"
};
var DA={"DNA / γενετική":"DNA / genetics","Άνθρωποι (συνάντηση)":"People (meeting)","Έγγραφο":"Document","Έρευνα":"Research","Ήλιος":"Sun","Ύπνος":"Sleep","Αγορές / σούπερ μάρκετ":"Shopping / supermarket","Αεροπλάνο (άδεια)":"Plane (leave)",
"Ανακοίνωση":"Announcement","Αναπηρικό αμαξίδιο":"Wheelchair","Αποφοίτηση / εξετάσεις":"Graduation / exams","Ασθενοφόρο":"Ambulance","Αστέρι":"Star","Αυτί / ακοή":"Ear / hearing","Αυτοκίνητο":"Car","Βαλίτσα":"Suitcase","Βιβλίο":"Book",
"Βιντεοκλήση":"Video call","Βουνό / εκδρομή":"Mountain / hike","Βραβείο / διάκριση":"Award","Γάτα":"Cat","Γιόγκα / διαλογισμός":"Yoga / meditation","Γράφημα / στατιστικά":"Chart / statistics","Γυαλιά / οφθαλμίατρος":"Glasses / ophthalmologist",
"Γυμναστική":"Exercise","Δείγμα / εξέταση αίματος":"Sample / blood test","Διατροφή":"Nutrition","Δώρο (γενέθλια)":"Gift (birthday)","Εγκέφαλος":"Brain","Εκκλησία":"Church","Εκτυπωτής":"Printer","Επανάληψη / ρουτίνα":"Repeat / routine",
"Επείγον / ενέργεια":"Urgent / action","Επισκευή / συντήρηση":"Repair / maintenance","Ευρώ":"Euro","Ζωγραφική / τέχνη":"Painting / art","Θέατρο":"Theatre","Θερμόμετρο":"Thermometer","Ιδέα":"Idea","Κάρτα / πληρωμή":"Card / payment",
"Καθαριότητα":"Cleaning","Καμπανάκι":"Bell","Καπέλο (μαθήματα)":"Cap (lectures)","Καρδιά (προσωπικά)":"Heart (personal)","Καρδιογράφημα":"ECG","Καφές":"Coffee","Κλειδί":"Key","Κλειδαριά / κωδικός":"Lock / password","Κλεψύδρα":"Hourglass",
"Κολύμβηση":"Swimming","Κομμωτήριο":"Hairdresser","Κουκκίδα":"Dot","Κρεβάτι / νοσηλεία":"Bed / admission","Κτίριο / υπηρεσία":"Building / office","Κύμα (ΗΕΓ)":"Wave (EEG)","Μάτι":"Eye","Μικροσκόπιο":"Microscope","Μικρόφωνο (διάλεξη)":"Microphone (talk)",
"Μουσική":"Music","Νέο / ιδέα":"New / idea","Νευρώνας":"Neuron","Ξυπνητήρι":"Alarm clock","Οδοντίατρος":"Dentist","Οικογένεια":"Family","Πάρτι":"Party","Παιδί":"Child","Παιχνίδι":"Toy","Παραλία / διακοπές":"Beach / holidays",
"Παρουσίαση":"Presentation","Πατουσάκι":"Paw","Πινέζα":"Pin","Πλοίο":"Ship","Ποδήλατο":"Bicycle","Πρόχειρο / ιστορικό":"Clipboard / history","Ρολόι":"Clock","Ρούχα":"Clothes","Σημαία / ορόσημο":"Flag / milestone","Σινεμά":"Cinema",
"Σκύλος":"Dog","Σπίτι":"Home","Σταυρός (ιατρικό)":"Cross (medical)","Στηθοσκόπιο":"Stethoscope","Στυλό / γράψιμο":"Pen / writing","Στόχος":"Target","Συζήτηση":"Conversation","Σύριγγα":"Syringe","Ταξίδι εξωτερικού":"Trip abroad",
"Τηλέφωνο":"Phone","Τικ (ολοκληρωμένα)":"Tick (completed)","Τούρτα":"Cake","Τράπεζα":"Bank","Τρένο / ΚΤΕΛ":"Train / bus","Υπογραφή":"Signature","Υπολογιστής":"Computer","Φάκελος":"Folder","Φαγητό":"Food","Φεγγάρι (εφημερία)":"Moon (on-call)",
"Φυτό / κήπος":"Plant / garden","Φωτογραφία":"Photo","Χάπι":"Pill","Χάρτης":"Map","Χαρτοφύλακας":"Briefcase","Χρήματα":"Money","Ψώνια":"Shopping"};
var GR=/[\u0370-\u03ff\u1f00-\u1fff]/;
var P=[];
function esc(s){return s.replace(/[.*+?^$()|[\]\\]/g,"\\$&")}
for(var k in D){if(k.indexOf("{}")>=0){P.push([new RegExp("^"+esc(k).replace(/\{\}/g,"(.+?)")+"$"),D[k],k.replace(/\{\}/g,"").length])}}
P.sort(function(a,b){return b[2]-a[2]});
function tr(s){
  if(D.hasOwnProperty(s)&&s.indexOf("{}")<0)return D[s];
  for(var i=0;i<P.length;i++){var m=P[i][0].exec(s);if(m&&P[i][2]<8){var ok=true;for(var c=1;c<m.length;c++){if(GR.test(m[c])&&tr(m[c])==null){ok=false;break}}if(!ok)continue}if(m){var out=P[i][1],j=1;out=out.replace(/\{\}/g,function(){var g=m[j++];return g==null?"":(D.hasOwnProperty(g)&&g.indexOf("{}")<0?D[g]:tr2(g))});return out}}
  if(s.indexOf(" · ")>0){var parts=s.split(" · "),ch=false;for(var q=0;q<parts.length;q++){var r=tr(parts[q]);if(r!=null){parts[q]=r;ch=true}}if(ch)return parts.join(" · ")}
  return null}
function tr2(g){var r=tr(g);return r==null?g:r}
window.PLANNER_TR=tr2;
var DONE=new WeakMap();
function doNode(n){var v=n.nodeValue;if(!v||!GR.test(v)||DONE.get(n)===v)return;var t=v.trim();var r=tr(t);var nv=r!=null?v.replace(t,function(){return r}):v;DONE.set(n,nv);if(nv!==v)n.nodeValue=nv}
var ATTR=["placeholder","title","aria-label"];
function doEl(el){for(var i=0;i<ATTR.length;i++){var a=el.getAttribute&&el.getAttribute(ATTR[i]);if(a&&GR.test(a)){var at=a.trim(),r=DA.hasOwnProperty(at)?DA[at]:tr(at);if(r!=null)el.setAttribute(ATTR[i],r)}}}
function walk(root){if(root.nodeType===3){doNode(root);return}if(root.nodeType!==1)return;var tag=root.tagName;if(tag==="SCRIPT"||tag==="STYLE"||tag==="TEXTAREA")return;
  if(root.isContentEditable)return;doEl(root);var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,null),n;
  while(n=w.nextNode()){if(n.nodeType===3){var p=n.parentNode;if(p&&(p.tagName==="TEXTAREA"||p.isContentEditable))continue;doNode(n)}else doEl(n)}}
var busy=false;
var mo=new MutationObserver(function(ms){if(busy)return;busy=true;try{for(var i=0;i<ms.length;i++){var m=ms[i];if(m.type==="childList"){for(var j=0;j<m.addedNodes.length;j++)walk(m.addedNodes[j])}
  else if(m.type==="characterData")doNode(m.target);else if(m.type==="attributes")doEl(m.target)}}finally{busy=false}});
function start(){walk(document.body);mo.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR})}
if(document.body)start();else document.addEventListener("DOMContentLoaded",start);
})();
