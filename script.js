const ADMIN_PASS="1234";
const KEY_MOV="caixa_mov";
const KEY_FI="caixa_fiados";
let chart;

function fmt(n){return "R$ "+(Number(n)||0).toFixed(2).replace(".",",");}
function nowISO(){return new Date().toLocaleString();}
function load(k){return JSON.parse(localStorage.getItem(k)||"[]");}
function save(k,v){localStorage.setItem(k,JSON.stringify(v));}

// --- LOGIN ---
document.getElementById("btn-login").onclick=()=>{
  const pass=document.getElementById("login-pass").value;
  if(pass===ADMIN_PASS){
    document.getElementById("login").style.display="none";
    document.getElementById("app").style.display="block";
    render();
  } else alert("Senha incorreta!");
};

// --- MOVIMENTAÇÃO ---
document.getElementById("add-mov").onclick=()=>{
  const cliente=document.getElementById("mov-cliente").value;
  const tipo=document.getElementById("mov-tipo").value;
  const desc=document.getElementById("mov-desc").value;
  const val=document.getElementById("mov-valor").value;
  if(!desc||!val)return alert("Preencha todos os campos!");
  const arr=load(KEY_MOV);
  arr.push({id:Date.now(),cliente:cliente||"",tipo,descricao:desc,valor:val,data:nowISO()});
  save(KEY_MOV,arr);
  document.getElementById("form-mov").reset();
  render();
};

// --- FIADOS ---
document.getElementById("add-fiado").onclick=()=>{
  const cli=document.getElementById("fiado-cliente").value;
  const val=document.getElementById("fiado-valor").value;
  const obs=document.getElementById("fiado-obs").value;
  if(!cli||!val)return alert("Preencha todos os campos!");
  const arr=load(KEY_FI);
  arr.push({id:Date.now(),cliente:cli,valor:val,obs:obs,date:nowISO(),status:'pendente'});
  save(KEY_FI,arr);
  document.getElementById("form-fiado").reset();
  render();
};

// --- MOSTRAR FIADOS ---
document.getElementById("show-fiados").onclick=()=>{
  const fi=load(KEY_FI);
  const body=document.getElementById("modal-body");
  if(fi.length===0) body.innerHTML="<p>Nenhum fiado cadastrado.</p>";
  else body.innerHTML=fi.map(f=>`
    <div style="margin-bottom:8px;" class="tooltip">
      <strong>${f.cliente}</strong> - ${fmt(f.valor)} - ${f.status}
      <span class="tooltiptext">${f.obs||""}</span><br>
      ${f.status==="pendente"?`<button class="btn btn-pago" onclick="marcarPago(${f.id})">Marcar como pago</button>`:"<span style='color:#10b981;font-weight:bold;'>Pago ✅</span>"}
    </div>
  `).join("");
  document.getElementById("modal").style.display="flex";
};
document.getElementById("close-modal").onclick=()=>document.getElementById("modal").style.display="none";

// --- MARCAR FIADO COMO PAGO ---
function marcarPago(id){
  const fi=load(KEY_FI);
  const idx=fi.findIndex(f=>f.id===id);
  if(idx>=0){
    fi[idx].status="pago";
    const mov=load(KEY_MOV);
    mov.push({id:Date.now(),cliente:fi[idx].cliente,tipo:"entrada",descricao:`Pagamento de fiado: ${fi[idx].cliente}`,valor:fi[idx].valor,data:nowISO()});
    save(KEY_MOV,mov);
    save(KEY_FI,fi);
    render();
    document.getElementById("show-fiados").click();
  }
}

// --- LIMPAR DADOS ---
document.getElementById("btn-clear").onclick=()=>{
  if(confirm("Deseja realmente limpar todos os dados?")){localStorage.clear();render();}
};

// --- EXPORTAR CSV ---
document.getElementById("btn-export-csv").onclick=()=>{
  const mov=load(KEY_MOV);
  if(mov.length===0)return alert("Não há movimentações para exportar.");
  let csv="Cliente,Tipo,Descrição,Valor,Data\n";
  mov.forEach(m=>csv+=`${m.cliente||""},${m.tipo},${m.descricao},${m.valor},${m.data}\n`);
  const blob=new Blob([csv],{type:"text/csv"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download="movimentacoes.csv";
  a.click();
  URL.revokeObjectURL(url);
};

// --- EXPORTAR PDF ---
document.getElementById("btn-export-pdf").onclick=()=>{
  const mov=load(KEY_MOV);
  if(mov.length===0)return alert("Não há movimentações para exportar.");
  let html=`<h2>Movimentações</h2><table border="1" cellpadding="5"><tr><th>Cliente</th><th>Tipo</th><th>Descrição</th><th>Valor</th><th>Data</th></tr>`;
  mov.forEach(m=>html+=`<tr><td>${m.cliente||""}</td><td>${m.tipo}</td><td>${m.descricao}</td><td>${fmt(m.valor)}</td><td>${m.data}</td></tr>`);
  html+="</table>";
  const win=window.open("","_blank");
  win.document.write(html);
  win.print();
};

// --- BACKUP ---
document.getElementById("btn-backup").onclick=()=>{
  const data={mov:load(KEY_MOV),fi:load(KEY_FI)};
  const blob=new Blob([JSON.stringify(data, null, 2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download="backup_caixa.json";
  a.click();
  URL.revokeObjectURL(url);
  alert("Backup realizado!");
};

// --- FILTROS ---
document.getElementById("filter-time").onchange=render;
document.getElementById("filter-client").oninput=render;

// --- RENDER ---
function render(){
  let mov=load(KEY_MOV);
  const fi=load(KEY_FI);

  // Filtros
  const filterTime=document.getElementById("filter-time").value;
  const filterClient=document.getElementById("filter-client").value.toLowerCase();
  const now=new Date();

  mov=mov.filter(m=>{
    let keep=true;
    const date=new Date(m.data);
    if(filterTime==="today") keep=date.toDateString()===now.toDateString();
    else if(filterTime==="7days") keep=(now-date)<=7*24*60*60*1000;
    else if(filterTime==="month") keep=date.getMonth()===now.getMonth() && date.getFullYear()===now.getFullYear();
    if(filterClient) keep=keep && (m.cliente||"").toLowerCase().includes(filterClient);
    return keep;
  });

  // Totais instantâneos
  let entradas=0,saidas=0;
  mov.forEach(m=>m.tipo==="entrada"?entradas+=+m.valor:saidas+=+m.valor);
  document.getElementById("total-entradas").textContent = fmt(entradas);
  document.getElementById("total-saidas").textContent = fmt(saidas);
  document.getElementById("saldo").textContent = fmt(entradas - saidas);

  // Tabela
  const tbody=document.querySelector("#tbl-mov tbody");
  tbody.innerHTML="";
  mov.slice().reverse().forEach(m=>{
    tbody.innerHTML+=`<tr>
      <td>${m.cliente||"-"}</td>
      <td>${m.tipo}</td>
      <td>${m.descricao}</td>
      <td>${fmt(m.valor)}</td>
      <td>${m.data}</td>
    </tr>`;
  });

  // Fiados
  const fiadosPendentes=fi.filter(f=>f.status==="pendente");
  document.getElementById("fiados-count").textContent=fiadosPendentes.length;
  document.getElementById("perdas").textContent=fmt(fiadosPendentes.reduce((s,f)=>s+ +f.valor,0));
  const preview=document.getElementById("fiados-preview");
  preview.innerHTML=fi.slice().reverse().slice(0,3).map(f=>`${f.cliente}: ${fmt(f.valor)} (${f.status})`).join("<br>");

  updateChart(entradas,saidas);
}

// --- CHART ---
function updateChart(entradas,saidas){
  const ctx=document.getElementById("chart-mov").getContext("2d");
  if(chart) chart.destroy();
  chart=new Chart(ctx,{
    type:"doughnut",
    data:{labels:["Entradas","Saídas"],datasets:[{data:[entradas,saidas],backgroundColor:["#10b981","#ef4444"]}]},
    options:{plugins:{legend:{labels:{color:"#e6eef6"}}}}
  });
}

// Inicializa
render();
