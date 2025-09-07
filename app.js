import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const dropArea = document.getElementById('dropArea');
const fileInput = document.getElementById('fileInput');
const pickBtn = document.getElementById('pickBtn');
const gallery = document.getElementById('gallery');
const tpl = document.getElementById('cardTpl');

function timeNow(){ return new Date().toLocaleString(); }

async function uploadFile(file){
  try {
    const ext = file.name.split('.').pop();
    const filename = `${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;
    const path = filename; // tidak pakai slash awal

    // upload ke bucket 'photos'
    const { data: uploadData, error: uploadErr } = await supabase.storage.from('photos').upload(path, file, { cacheControl: '3600', upsert: false });
    if(uploadErr){
      console.error('Upload error', uploadErr);
      return null;
    }

    // ambil public URL (bucket harus public)
    const { data: urlData } = supabase.storage.from('photos').getPublicUrl(path);
    const publicUrl = urlData?.publicUrl ?? null;
    if(!publicUrl) return null;

    // simpan metadata ke tabel photos
    const { error: insertErr } = await supabase.from('photos').insert([
      { name: file.name, url: publicUrl, owner: 'Anonim' }
    ]);
    if(insertErr){ console.error('Insert metadata error', insertErr); }

    return true;
  } catch (e) {
    console.error(e);
    return null;
  }
}

async function handleFiles(files){
  const maxSize = 10 * 1024 * 1024; // 10MB
  const valid = Array.from(files).filter(f => f.type.startsWith('image/') && f.size <= maxSize);
  if(valid.length === 0) return alert('Tidak ada file gambar valid (atau ukuran >10MB)');

  // upload satu-per-satu (sederhana)
  for(const f of valid){
    await uploadFile(f);
  }
  // refresh gallery setelah upload
  await loadPhotos();
}

async function loadPhotos(){
  const { data, error } = await supabase.from('photos').select('*').order('created_at', { ascending: false });
  if(error){ console.error(error); return; }
  gallery.innerHTML = '';
  data.forEach(row => {
    const el = tpl.content.cloneNode(true);
    el.querySelector('.card-img').src = row.url;
    el.querySelector('.owner').textContent = row.owner ?? 'Anonim';
    el.querySelector('.time').textContent = new Date(row.created_at).toLocaleString();
    gallery.appendChild(el);
  });
}

// drag & drop handlers
['dragenter','dragover'].forEach(ev => {
  dropArea.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); dropArea.classList.add('dragover'); });
});
['dragleave','drop'].forEach(ev => {
  dropArea.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); dropArea.classList.remove('dragover'); });
});
dropArea.addEventListener('drop', e => {
  if(e.dataTransfer?.files) handleFiles(e.dataTransfer.files);
});

pickBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', e => handleFiles(e.target.files));

// inisialisasi: load gallery saat buka
loadPhotos();
