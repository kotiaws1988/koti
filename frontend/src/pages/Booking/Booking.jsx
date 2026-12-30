import React, { useEffect, useState } from 'react';
import { request, money, ask, say } from '../../services/api';
import { Actions, Table, Status, Modal } from '../../components/Common';

export default function Booking({refresh}) {
  const [projects,setProjects]=useState([]),[floats,setFloats]=useState([]),[rows,setRows]=useState([]),[customers,setCustomers]=useState([]);
  const [projectId,setProjectId]=useState(''),[floatId,setFloatId]=useState(''),[customerName,setCustomerName]=useState(''),[customerCid,setCustomerCid]=useState(''),[salePrice,setSalePrice]=useState('');
  const [edit,setEdit]=useState(null),[showCustomer,setShowCustomer]=useState(false),[newCustomer,setNewCustomer]=useState(''),[newPhone,setNewPhone]=useState(''),[newAddress,setNewAddress]=useState(''),[newEmail,setNewEmail]=useState('');
  const [record,setRecord]=useState(null),[editDraft,setEditDraft]=useState(null);
  const load=()=>request('/bookings').then(setRows).catch(e=>say(e.message));
  const loadCustomers=()=>request('/customers').then(setCustomers).catch(e=>say(e.message));
  useEffect(()=>{request('/projects').then(setProjects).catch(()=>{});load();loadCustomers();},[]);
  useEffect(()=>{if(projectId)request(`/projects/${projectId}/floats?status=AVAILABLE`).then(setFloats).catch(()=>setFloats([]));else setFloats([]);setFloatId('');},[projectId]);
  const selected=floats.find(f=>String(f.id)===String(floatId));
  const selectedCustomer=customers.find(c=>c.name===customerName);
  async function addCustomer(e){e.preventDefault();try{const c=await request('/customers',{method:'POST',body:JSON.stringify({name:newCustomer,phone:newPhone,address:newAddress,email:newEmail.trim()||null})});await loadCustomers();setCustomerName(c.name);setCustomerCid(c.cid);setNewCustomer('');setNewPhone('');setNewAddress('');setNewEmail('');setShowCustomer(false);say('Customer added and selected');}catch(e){say(e.message);}}
  async function save(e){e.preventDefault();try{const b=await request('/bookings',{method:'POST',body:JSON.stringify({projectId:Number(projectId),floatId:Number(floatId),customerName,salePrice:Number(salePrice)})});say(`Booking saved. PB Number: ${b.pbNo}`);setCustomerName('');setCustomerCid('');setSalePrice('');setProjectId('');setFloatId('');load();refresh();}catch(e){say(e.message);}}
  function view(b){setRecord(b);}
  function editBooking(b){setEditDraft({id:b.id,customerName:b.customerName,salePrice:b.salePrice});}
  async function saveEdit(event){event.preventDefault();try{await request(`/bookings/${editDraft.id}`,{method:'PUT',body:JSON.stringify({customerName:editDraft.customerName,salePrice:Number(editDraft.salePrice)})});setEditDraft(null);await load();if(refresh)refresh();say('Booking updated');}catch(e){say(e.message);}}
  async function cancel(b){if(!ask(`Cancel booking ${b.pbNo} for ${b.customerName}?\nThe float will become AVAILABLE for another customer. Booking and receipt history will be retained.`))return;try{await request(`/bookings/${b.id}/cancel`,{method:'POST'});say('Booking cancelled. Float is available again.');load();refresh();}catch(e){say(e.message);}}
  return <section><div className="section-head"><div><h2>Booking</h2><p>Book an available float; PB number is generated automatically</p></div></div>
    <form className="panel form" onSubmit={save}><div className="field"><label>Project</label><select required value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Select project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <div className="field"><label>Available float</label><select required value={floatId} onChange={e=>setFloatId(e.target.value)}><option value="">Select float</option>{floats.map(f=><option key={f.id} value={f.id}>Float {f.floatNumber} — {f.squareYards} sq. yards</option>)}</select></div>
      <div className="field"><label>Square yards</label><input readOnly value={selected?.squareYards??''} placeholder="Auto populated"/></div>
      <div className="field"><label>Customer</label><div className="inline-control"><select required value={customerName} onChange={e=>{setCustomerName(e.target.value);const c=customers.find(x=>x.name===e.target.value);setCustomerCid(c?.cid||'');}}><option value="">Select customer</option>{customers.map(c=><option key={c.id} value={c.name}>{c.name} ({c.cid})</option>)}</select><button type="button" className="secondary" onClick={()=>setShowCustomer(true)}>+ Add</button></div></div>
      <div className="field"><label>CID</label><input readOnly value={selectedCustomer?.cid||customerCid} placeholder="Auto populated from customer"/></div>
      <div className="field"><label>PB number</label><input readOnly value="Generated automatically on save"/></div>
      <div className="field"><label>Sale price (₹)</label><input required type="number" min=".01" step=".01" value={salePrice} onChange={e=>setSalePrice(e.target.value)}/></div>
      <div className="full"><button disabled={!projects.length}>Save booking</button></div></form>
    <div className="panel"><h3>Booking dashboard</h3><Table headers={['PB No','Customer','Project','Float','Sale price','Status','Actions']} rows={rows.map(b=>[b.pbNo,b.customerName,b.projectName,b.floatNo,money(b.salePrice),<Status value={b.status}/>,<Actions onView={()=>view(b)} onEdit={b.status==='BOOKED'?()=>editBooking(b):null} onDelete={b.status==='BOOKED'?()=>cancel(b):null} deleteLabel="Cancel"/>])}/></div>
  <Modal open={Boolean(record)} title={`Booking ${record?.pbNo || ''}`} subtitle="Complete booking record" onClose={()=>setRecord(null)} footer={<button type="button" className="secondary" onClick={()=>setRecord(null)}>Close</button>}>
    {record&&<div className="modal-detail-grid">
      <div className="modal-detail"><small>Customer</small><strong>{record.customerName}</strong></div>
      <div className="modal-detail"><small>CID</small><strong>{record.cid || '-'}</strong></div>
      <div className="modal-detail"><small>Project</small><strong>{record.projectName}</strong></div>
      <div className="modal-detail"><small>Float</small><strong>{record.floatNo}</strong></div>
      <div className="modal-detail"><small>Area</small><strong>{record.squareYards} sq. yards</strong></div>
      <div className="modal-detail"><small>Status</small><Status value={record.status}/></div>
      <div className="modal-detail"><small>Sale price</small><strong>{money(record.salePrice)}</strong></div>
      <div className="modal-detail"><small>Collected</small><strong>{money(record.collectedAmount)}</strong></div>
    </div>}
  </Modal>
  <Modal open={Boolean(editDraft)} title="Edit booking" subtitle="Update customer or sale price" onClose={()=>setEditDraft(null)} footer={<><button type="button" className="secondary" onClick={()=>setEditDraft(null)}>Cancel</button><button type="submit" form="booking-edit-form">Save changes</button></>}>
    {editDraft&&<form id="booking-edit-form" className="modal-edit-form" onSubmit={saveEdit}>
      <div className="field"><label>Customer name</label><input required value={editDraft.customerName} onChange={e=>setEditDraft({...editDraft,customerName:e.target.value})}/></div>
      <div className="field"><label>Sale price (₹)</label><input required type="number" min=".01" step=".01" value={editDraft.salePrice} onChange={e=>setEditDraft({...editDraft,salePrice:e.target.value})}/></div>
    </form>}
  </Modal>
  {showCustomer&&<div className="modal-backdrop"><form className="panel customer-modal" onSubmit={addCustomer}><div className="section-head"><h3>Add customer</h3><button type="button" className="secondary" onClick={()=>setShowCustomer(false)}>Close</button></div><div className="field"><label>Customer name</label><input autoFocus required value={newCustomer} onChange={e=>setNewCustomer(e.target.value)}/></div><div className="field"><label>Phone (optional)</label><input value={newPhone} onChange={e=>setNewPhone(e.target.value)}/></div><div className="field"><label>Address (optional)</label><input maxLength={500} value={newAddress} onChange={e=>setNewAddress(e.target.value)}/></div><div className="field"><label>Email (optional; needed for portal login)</label><input type="email" value={newEmail} onChange={e=>setNewEmail(e.target.value)}/></div><p className="muted">CID will be generated automatically when you save this customer.</p><button>Save customer</button></form></div>}
  </section>;
}