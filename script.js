const STEPS=["booked","picked_up","washing","qc","delivered"];
const STEP_LABELS={booked:"Booked",picked_up:"Picked up",washing:"Washing",qc:"QC",delivered:"Delivered"};

function go(name){
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.getElementById("page-"+name).classList.add("active");
  document.querySelectorAll("#navLinks button").forEach(b=>{
    b.classList.toggle("active", b.dataset.nav===name);
  });
  window.scrollTo({top:0,behavior:"smooth"});
  if(name==="booking") loadProfileSummary(), calcPrice();
  if(name==="dashboard") renderOrders();
  if(name==="profile") loadProfileForm();
}
document.querySelectorAll("#navLinks button").forEach(b=>b.onclick=()=>go(b.dataset.nav));

/* PROFILE */
function loadProfileForm(){
  const p=JSON.parse(localStorage.getItem("careProfile")||"null");
  if(p){
    document.getElementById("detergent").value=p.detergent;
    document.getElementById("softener").value=p.softener;
    document.getElementById("temp").value=p.temp;
  }
  if (typeof updateProfileUI === "function") {
      updateProfileUI();
  }
}

function saveProfile(){
  const p={
    detergent:document.getElementById("detergent").value,
    softener:document.getElementById("softener").value,
    temp:document.getElementById("temp").value
  };
  localStorage.setItem("careProfile", JSON.stringify(p));
  go("booking");
}

/* BOOKING */
let hostelOn=false;
function toggleHostel(){
  hostelOn=!hostelOn;
  document.getElementById("hostelSwitch").classList.toggle("on", hostelOn);
  calcPrice();
}
function getProfile(){
  return JSON.parse(localStorage.getItem("careProfile")||'{"detergent":"Standard","softener":"Yes","temp":"Warm"}');
}
function loadProfileSummary(){
  const p=getProfile();
  document.getElementById("profileSummary").innerHTML=
    `<b>Your Care Profile</b> ${p.detergent} •  Softener: ${p.softener} •  ${p.temp} water`;
}
function calcPrice(){
  const w=+document.getElementById("weight").value;
  document.getElementById("wLbl").textContent=w;
  const p=getProfile();
  const base=40*w;
  const extras={Ezee:30,Hypoallergenic:20,Ariel:15,Standard:0};
  const ex=extras[p.detergent]||0;
  let total=base+ex;
  let bd=`Base ₹${base} (${w}kg × ₹40)`;
  if(ex) bd+=` + ${p.detergent} ₹${ex}`;
  if(hostelOn){
    const disc=Math.round(total*0.3);
    total-=disc;
    bd+=` − Hostel 30% (₹${disc})`;
  }
  document.getElementById("totalAmt").textContent="₹"+total;
  document.getElementById("breakdown").textContent=bd;
  return total;
}

/* CONFIRM */
let pendingOrder=null;
function goConfirm(){
  const addr=document.getElementById("address").value.trim();
  const date=document.getElementById("pickupDate").value;
  if(!addr){alert("Please add a pickup address");return}
  if(!date){alert("Please pick a date");return}
  pendingOrder={
    id:"CL"+Date.now().toString().slice(-6),
    address:addr,date,weight:+document.getElementById("weight").value,
    price:calcPrice(),profile:getProfile(),hostel:hostelOn,
    status:"booked",createdAt:new Date().toISOString(),items:null
  };
  document.getElementById("preview").style.display="none";
  document.getElementById("aiResult").style.display="none";
  document.getElementById("photo").value="";
  go("confirm");
}
function handlePhoto(e){
  const f = e.target.files[0]; 
  if(!f) return;
  
  // Show the image preview
  const img = document.getElementById("preview");
  img.src = URL.createObjectURL(f); 
  img.style.display = "block";
  
  // Hide the AI result box until the button is clicked
  const ai = document.getElementById("aiResult");
  ai.style.display = "none";
  ai.innerHTML = "";
}
async function placeOrder() {
// Disable the button to prevent spamming the API
document.querySelector('button[onclick="placeOrder()"]').disabled = true;
    if (!pendingOrder) {
        alert("No order to place");
        return;
    }

    let photoInput = document.getElementById('photo');
    let photo = photoInput ? photoInput.files[0] : null;
    let msgDiv = document.getElementById('aiResult');

    function finalizeOrder() {
        const orders = JSON.parse(localStorage.getItem("orders") || "[]");
        orders.unshift(pendingOrder);
        localStorage.setItem("orders", JSON.stringify(orders));
        pendingOrder = null;
        alert("✅ Order placed successfully!");
        go("dashboard");
    }

    if (!photo) {
        if (msgDiv) {
            msgDiv.style.display = "block";
            msgDiv.innerHTML = '⚠️ No photo uploaded - manual check only';
        }
        finalizeOrder();
        return;
    }

    if (msgDiv) {
        msgDiv.style.display = "block";
        msgDiv.innerHTML = '🤖 AI is analyzing your laundry pile... please wait!';
    }

    const reader = new FileReader();
    reader.readAsDataURL(photo);
    
    reader.onload = async function () {
        try {
            const base64Data = reader.result.split(',')[1];
            
            
            
const keyPart1 = 'AQ.Ab8RN6LvbuR';
const keyPart2 = 'EKOB97cIjvzJlKc6w7Aj_XFHpblz9HvOiOCTwXw';
const apiKey = keyPart1 + keyPart2;            
            //  THE FIX: Changed from gemini-2.5-flash lite to gemini-1.5-flash coz yk 2.5 had high demand spikes :)
const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`;

const requestBody = {
    contents: [{
        parts: [
            { text: "Analyze this laundry pile image. Count the total number of items. Return ONLY a short string like '🤖 AI scanned: 6 items!'" },
            { inline_data: { mime_type: photo.type, data: base64Data } }
        ]
    }]
};
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error?.message || "Failed to connect to Google AI");
            }

            const aiResult = data.candidates[0].content.parts[0].text;
            
            const match = aiResult.match(/\d+/);
            if (match && pendingOrder) {
                pendingOrder.items = parseInt(match[0]); 
            }

            if (msgDiv) {
                msgDiv.innerHTML = `<span style="color: #E67E22; font-weight: bold;">${aiResult}</span>`;
            }
            
            setTimeout(finalizeOrder, 3000);

        } catch (error) {
            alert("AI Scan Error: " + error.message); 
            if (msgDiv) msgDiv.innerHTML = '⚠️ AI scan failed. Proceeding manually.';
            setTimeout(finalizeOrder, 2000);
        }
    };
}/* DASHBOARD */
function renderOrders(){
  const orders=JSON.parse(localStorage.getItem("orders")||"[]");
  const list=document.getElementById("ordersList");
  if(!orders.length){
    list.innerHTML=`<div class="empty"><div class="big">🧺</div><div>No orders yet. Book your first wash!</div></div>`;
    return;
  }
  list.innerHTML=orders.map(o=>{
    const curIdx=STEPS.indexOf(o.status);
    const tl=STEPS.map((s,i)=>{
      const cls=i<curIdx?"done":i===curIdx?"done current":"";
      return `<div class="step ${cls}">${STEP_LABELS[s]}</div>`;
    }).join("");
    return `<div class="order">
      <div class="order-head">
        <div>
          <div class="oid">#${o.id} ${o.hostel?'<span class="badge" style="background:var(--mint);color:var(--indigo)">Hostel</span>':''}</div>
          <div class="ometa">📍 ${o.address} • 📅 ${o.date} • ⚖️ ${o.weight}kg • 🧴 ${o.profile.detergent}${o.items?` • 👕 ${o.items} items`:""}</div>
        </div>
        <div class="oprice">₹${o.price}</div>
      </div>
      <div class="timeline">${tl}</div>
    </div>`;
  }).join("");
}

/* INIT */
loadProfileForm();
document.getElementById("pickupDate").valueAsDate=new Date();