const guestKey = 'leads_guest'
let allLeads = []
let editingId = null

function qs(id){return document.getElementById(id)}

function normalizeInstagramUrl(value){
  if(!value) return ''
  value = value.trim()
  if(value.includes('instagram.com')){
    return value.startsWith('http') ? value : 'https://'+value.replace(/^https?:\/\//,'')
  }
  return 'https://instagram.com/'+value.replace(/^@/,'')
}

function extractInstagramUsername(value){
  if(!value) return ''
  value = value.trim()
  if(value.startsWith('@')) return value
  const match = value.match(/(?:instagram\.com\/)?([a-zA-Z0-9_.]+)/)
  return match ? '@' + match[1] : value
}

function loadLeadsLocal(){
  const raw = localStorage.getItem(guestKey)
  return raw ? JSON.parse(raw) : []
}

function saveLeadsLocal(list){
  localStorage.setItem(guestKey, JSON.stringify(list))
}

function updateStats(list){
  qs('leadCount').textContent = list.length
}

function getFilteredLeads(list){
  const search = qs('searchInput').value.trim().toLowerCase()
  const sourceFilter = qs('filterSource').value
  const icpFilter = qs('filterIcp').value
  list = list || allLeads
  return list.filter(lead=>{
    const sourceMatch = !sourceFilter || lead.source === sourceFilter
    const icpMatch = !icpFilter || lead.icp === icpFilter
    if(!search) return sourceMatch && icpMatch
    const combined = `${lead.name||''} ${lead.instagram||''} ${lead.source||''}`.toLowerCase()
    return combined.includes(search) && sourceMatch && icpMatch
  })
}

function renderFromList(list){
  const ul = qs('leadsList')
  ul.innerHTML = ''
  if(!list || list.length===0){
    ul.innerHTML = '<li class="lead-item">No leads found.</li>'
    updateStats([])
    return
  }

  list.forEach(lead=>{
    const li = document.createElement('li')
    li.className = 'lead-item'

    const meta = document.createElement('div')
    meta.className = 'lead-meta'
    const h = document.createElement('h3')
    h.textContent = lead.name || '(no name)'
    const p = document.createElement('p')
    const instaUsername = extractInstagramUsername(lead.instagram)
    const instaUrl = normalizeInstagramUrl(lead.instagram)
    p.innerHTML = `<a href="${instaUrl}" target="_blank" rel="noopener">${instaUsername}</a> • Source: ${lead.source || 'Unknown'}`
    meta.appendChild(h)
    meta.appendChild(p)

    const details = document.createElement('div')
    details.style.marginTop = '8px'
    details.style.fontSize = '13px'
    details.style.color = '#9aa4b2'
    if(lead.phone) details.innerHTML += `Phone: ${lead.phone}<br/>`
    if(lead.icp) details.innerHTML += `ICP: ${lead.icp}<br/>`
    if(lead.stage) details.innerHTML += `Stage: ${lead.stage}`
    meta.appendChild(details)

    const actions = document.createElement('div')
    actions.className = 'lead-actions'
    const editBtn = document.createElement('button')
    editBtn.textContent = 'Edit'
    editBtn.onclick = ()=> startEdit(lead.id)
    const delBtn = document.createElement('button')
    delBtn.textContent = 'Delete'
    delBtn.onclick = ()=> deleteLead(lead.id)
    actions.appendChild(editBtn)
    actions.appendChild(delBtn)

    const commentsPanel = document.createElement('div')
    commentsPanel.className = 'comments-panel'
    const commentsHeader = document.createElement('div')
    commentsHeader.className = 'comments-header'
    const comments = Array.isArray(lead.comments) ? lead.comments : []
    commentsHeader.textContent = `${comments.length} comment${comments.length === 1 ? '' : 's'}`

    const commentsList = document.createElement('div')
    commentsList.className = 'comments-list'
    if(comments.length === 0){
      const empty = document.createElement('div')
      empty.className = 'comment-item comment-empty'
      empty.textContent = 'No comments yet.'
      commentsList.appendChild(empty)
    } else {
      comments.forEach(comment => {
        const commentItem = document.createElement('div')
        commentItem.className = 'comment-item'
        commentItem.textContent = comment.text
        commentsList.appendChild(commentItem)
      })
    }

    const commentForm = document.createElement('form')
    commentForm.className = 'comment-form'
    const commentArea = document.createElement('textarea')
    commentArea.placeholder = 'Add a comment to this lead'
    const commentSubmit = document.createElement('button')
    commentSubmit.type = 'submit'
    commentSubmit.className = 'btn primary'
    commentSubmit.textContent = 'Save comment'
    commentForm.appendChild(commentArea)
    commentForm.appendChild(commentSubmit)

    commentForm.addEventListener('submit', async e=>{
      e.preventDefault()
      const text = commentArea.value.trim()
      if(!text) return
      await addCommentToLead(lead.id, text)
      commentArea.value = ''
    })

    commentsPanel.appendChild(commentsHeader)
    commentsPanel.appendChild(commentsList)
    commentsPanel.appendChild(commentForm)

    li.appendChild(meta)
    li.appendChild(actions)
    li.appendChild(commentsPanel)
    ul.appendChild(li)
  })

  updateStats(list)
}

function escapeCsv(val){
  if(val===undefined || val===null) return ''
  const s = String(val)
  if(s.includes('"') || s.includes(',') || s.includes('\n')){
    return '"'+s.replace(/"/g,'""')+'"'
  }
  return s
}

function buildCsv(leads){
  const headers = ['id','name','instagram','phone','source','icp','stage']
  const rows = [headers.map(escapeCsv).join(',')]
  leads.forEach(l=>{
    const base = [l.id || '', l.name || '', normalizeInstagramUrl(l.instagram)||'', l.phone||'', l.source || '', l.icp||'', l.stage||'']
    rows.push(base.map(escapeCsv).join(','))
  })
  return rows.join('\n')
}


async function addCommentToLead(id, text){
  const lead = allLeads.find(l=>l.id===id)
  if(!lead) return
  const comments = Array.isArray(lead.comments) ? [...lead.comments] : []
  comments.push({ id: 'c_' + Date.now().toString(), text, createdAt: new Date().toISOString() })
  const leadIdx = allLeads.findIndex(l=>l.id===id)
  allLeads[leadIdx] = { ...lead, comments }
  saveLeadsLocal(allLeads)
  renderFromList(getFilteredLeads(allLeads))
}

function clearForm(){
  qs('name').value = ''
  qs('instagram').value = ''
  qs('phone').value = ''
  qs('sourceSelect').value = 'Instagram'
  qs('newSource').value = ''
  qs('newSource').classList.add('hidden')
  qs('icpSelect').value = ''
  qs('stageSelect').value = ''
  editingId = null
  qs('saveBtn').textContent = 'Save Lead'
}

async function startEdit(id){
  const lead = allLeads.find(l=>l.id===id)
  if(!lead) return
  qs('name').value = lead.name||''
  qs('instagram').value = lead.instagram||''
  qs('phone').value = lead.phone||''
  qs('icpSelect').value = lead.icp||''
  qs('stageSelect').value = lead.stage||''
  if([...qs('sourceSelect').options].some(o=>o.value===lead.source)){
    qs('sourceSelect').value = lead.source
    qs('newSource').classList.add('hidden')
  } else {
    qs('sourceSelect').value = '__add_new__'
    qs('newSource').classList.remove('hidden')
    qs('newSource').value = lead.source
  }
  editingId = id
  qs('saveBtn').textContent = 'Update Lead'
  window.scrollTo({top:0,behavior:'smooth'})
}

async function deleteLead(id){
  if(!confirm('Delete this lead?')) return
  allLeads = allLeads.filter(l=>l.id!==id)
  saveLeadsLocal(allLeads)
  renderFromList(getFilteredLeads(allLeads))
}

async function refreshLeads(){
  allLeads = loadLeadsLocal()
  renderFromList(getFilteredLeads(allLeads))
}

document.addEventListener('DOMContentLoaded', async ()=>{
  qs('sourceSelect').addEventListener('change', e=>{
    if(e.target.value==='__add_new__') qs('newSource').classList.remove('hidden')
    else qs('newSource').classList.add('hidden')
  })

  qs('leadForm').addEventListener('submit', async e=>{
    e.preventDefault()
    const name = qs('name').value.trim()
    const instagram = qs('instagram').value.trim()
    let source = qs('sourceSelect').value
    if(source === '__add_new__') source = qs('newSource').value.trim() || 'Other'
    const phone = qs('phone').value.trim()
    const icp = qs('icpSelect').value
    const stage = qs('stageSelect').value
    if(!name || !instagram) return

    const existing = allLeads.find(l=>l.id===editingId)
    const lead = {
      id: editingId || 'lead_' + Date.now().toString(),
      name,
      instagram,
      source,
      phone,
      icp,
      stage,
      comments: existing ? existing.comments : []
    }

    const idx = allLeads.findIndex(l=>l.id===lead.id)
    if(idx > -1) allLeads[idx] = lead
    else allLeads.unshift(lead)
    
    saveLeadsLocal(allLeads)
    clearForm()
    renderFromList(getFilteredLeads(allLeads))
  })

  qs('clearBtn').addEventListener('click', ()=> clearForm())
  qs('searchInput').addEventListener('input', ()=> renderFromList(getFilteredLeads()))
  qs('filterSource').addEventListener('change', ()=> renderFromList(getFilteredLeads()))
  qs('filterIcp').addEventListener('change', ()=> renderFromList(getFilteredLeads()))

  qs('exportBtn').addEventListener('click', ()=>{
    const json = JSON.stringify(allLeads, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `leads_${Date.now()}.json`
    link.click()
  })

  qs('exportCsvBtn').addEventListener('click', ()=>{
    const csv = buildCsv(allLeads)
    const blob = new Blob([csv], { type: 'text/csv' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `leads_${Date.now()}.csv`
    link.click()
  })

  qs('importFile').addEventListener('change', async e=>{
    const file = e.target.files[0]
    if(!file) return
    const text = await file.text()
    try{
      const imported = JSON.parse(text)
      if(Array.isArray(imported)){
        allLeads = imported
        saveLeadsLocal(allLeads)
        await refreshLeads()
        alert('Leads imported successfully')
      }
    } catch{
      alert('Invalid JSON format')
    }
    qs('importFile').value = ''
  })

  qs('clearAll').addEventListener('click', ()=>{
    if(!confirm('Clear ALL leads? This cannot be undone.')) return
    allLeads = []
    saveLeadsLocal([])
    renderFromList([])
  })

  await refreshLeads()
})
