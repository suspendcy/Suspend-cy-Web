/* Suspend-cy Studio · interaksi papan tugas ala Trello (geser kartu, ganti yang mengerjakan), toast, menu. */
(function(){
  var token=document.querySelector('meta[name=csrf-token]').content;
  var toastEl=document.getElementById('toast'),tt;
  function toast(t){toastEl.textContent=t;toastEl.hidden=false;clearTimeout(tt);tt=setTimeout(function(){toastEl.hidden=true},3200)}
  if(toastEl&&!toastEl.hidden)tt=setTimeout(function(){toastEl.hidden=true},3600);
  function patch(id,body){return fetch('/tugas/'+id,{method:'PATCH',headers:{'Content-Type':'application/json','Accept':'application/json','X-CSRF-TOKEN':token},body:JSON.stringify(body)}).then(function(r){if(!r.ok)throw r;return r.json()})}
  var dragId=null;
  document.addEventListener('dragstart',function(e){var c=e.target.closest&&e.target.closest('[data-tboard] .card[data-id]');if(!c)return;dragId=c.dataset.id;c.classList.add('dragging');try{e.dataTransfer.setData('text/plain',dragId)}catch(x){}});
  document.addEventListener('dragend',function(e){var c=e.target.closest&&e.target.closest('.card');if(c)c.classList.remove('dragging');dragId=null;document.querySelectorAll('.col.drop').forEach(function(x){x.classList.remove('drop')})});
  document.addEventListener('dragover',function(e){var c=e.target.closest&&e.target.closest('[data-tboard] .col[data-col]');if(!c||!dragId)return;e.preventDefault();document.querySelectorAll('.col.drop').forEach(function(x){if(x!==c)x.classList.remove('drop')});c.classList.add('drop')});
  document.addEventListener('drop',function(e){var col=e.target.closest&&e.target.closest('[data-tboard] .col[data-col]');if(!col||!dragId)return;e.preventDefault();
    var card=document.querySelector('[data-tboard] .card[data-id="'+dragId+'"]'),from=card.closest('.col');col.classList.remove('drop');if(from===col)return;
    var h=col.querySelector('.col-h');h.after(card);
    [from,col].forEach(function(c){c.querySelector('.col-h span').textContent=c.querySelectorAll('.card').length});
    patch(card.dataset.id,{status:col.dataset.col}).then(function(){toast('Dipindah ke '+col.querySelector('.col-h').firstChild.textContent.trim())}).catch(function(){toast('Gagal menyimpan, muat ulang halaman');location.reload()})});
  document.addEventListener('change',function(e){var s=e.target.closest&&e.target.closest('[data-assign]');if(!s)return;
    patch(s.dataset.assign,{assignee:s.value}).then(function(r){var card=s.closest('.card');card.querySelector('[data-who]').textContent=r.who||'belum ada';card.querySelector('[data-aibadge]').hidden=!r.ai;
      var av=card.querySelector('.avatar'),opt=s.options[s.selectedIndex];av.textContent=r.who?(r.ai?r.who.replace('Agen ','').slice(0,2).toUpperCase():r.who.split(/\s|·/).filter(Boolean).slice(0,2).map(function(w){return w[0]}).join('').toUpperCase()):'?';av.style.background=r.ai?'#2F6FD6':'var(--surface-2)';
      toast(r.who?(r.ai?r.who+' mengerjakan tugas ini':'Dikerjakan '+r.who):'Yang mengerjakan dikosongkan')}).catch(function(){toast('Gagal menyimpan')})});
  var rail=document.getElementById('rail'),mb=document.getElementById('menuBtn'),sc=document.getElementById('navScrim');
  if(mb)mb.addEventListener('click',function(){var o=!rail.classList.contains('open');rail.classList.toggle('open',o);mb.setAttribute('aria-expanded',o);sc.hidden=!o});
  if(sc)sc.addEventListener('click',function(){rail.classList.remove('open');sc.hidden=true});
})();
