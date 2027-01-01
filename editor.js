(() => {
  const owner="hsduhfidthrg", repo="fond-shchelbana", branch="main";
  const ids={"ao-001":"АО-001","ao-002":"АО-002","ao-003":"АО-003","ao-004":"АО-004","am-005":"АМ-005","am-006":"АМ-006"};
  let token="", currentHtml="", currentImage=null;
  const $=id=>document.getElementById(id);
  const status=(message,type="")=>{$("editorStatus").textContent=message;$("editorStatus").className="editor-status "+type;};
  const headers=()=>({"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"});
  const api=async(path,options={})=>{
    const response=await fetch("https://api.github.com/repos/"+owner+"/"+repo+"/contents/"+path,{...options,headers:{...headers(),...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.message||("GitHub API: "+response.status));
    return data;
  };
  const decode=base64=>{
    const binary=atob(base64.replace(/\s/g,""));
    const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  };
  const encode=text=>{
    const bytes=new TextEncoder().encode(text);let binary="";
    for(let i=0;i<bytes.length;i+=0x8000) binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    return btoa(binary);
  };
  const load=async()=>{
    const slug=$("objectSelect").value;
    status("Загружаю карточку из GitHub...");
    try{
      const data=await api(slug+".html?ref="+branch);
      currentHtml=decode(data.content);
      const doc=new DOMParser().parseFromString(currentHtml,"text/html");
      $("objectTitle").value=doc.querySelector(".detail-heading h1")?.textContent.trim()||"";
      const sections=[...doc.querySelectorAll(".detail-data .record-section:not(.record-meta)")];
      $("generalText").value=sections[0]?.querySelector("p")?.textContent.trim()||"";
      $("anomalyText").value=sections[1]?.querySelector("p")?.textContent.trim()||"";
      $("containmentText").value=sections[2]?.querySelector("p")?.textContent.trim()||"";
      const meta=[...doc.querySelectorAll(".record-meta>div b")];
      $("statusText").value=meta[0]?.textContent.trim()||"ЧЕРНОВИК";
      $("departmentText").value=meta[1]?.textContent.trim()||"АНОМАЛЬНЫЙ ОТДЕЛ";
      const img=doc.querySelector(".detail-photo img");
      $("imagePreview").hidden=!img;
      if(img){$("imagePreview").src=img.getAttribute("src");}else{$("imagePreview").removeAttribute("src");}
      currentImage=null;
      $("imageFile").value="";
      status("Карточка "+ids[slug]+" загружена.");
    }catch(error){status("Не удалось загрузить карточку: "+error.message,"error");}
  };
  $("connectButton").addEventListener("click",async()=>{
    const candidate=$("githubToken").value.trim();
    if(!candidate){$("connectionState").textContent="Сначала вставь токен.";return;}
    token=candidate;
    $("connectButton").disabled=true;
    try{
      const r=await fetch("https://api.github.com/repos/"+owner+"/"+repo,{headers:headers()});
      if(!r.ok) throw new Error(r.status===401?"GitHub не принял токен. Проверь его и права доступа.":"Нет доступа к репозиторию ("+r.status+").");
      $("editorPanel").hidden=false;
      $("connectionState").textContent="Подключение подтверждено.";
      $("githubToken").value="";
      await load();
    }catch(error){token="";$("connectionState").textContent=error.message;}
    finally{$("connectButton").disabled=false;}
  });
  $("objectSelect").addEventListener("change",load);
  $("reloadButton").addEventListener("click",load);
  $("imageFile").addEventListener("change",()=>{
    const file=$("imageFile").files[0];
    currentImage=file||null;
    if(file){$("imagePreview").src=URL.createObjectURL(file);$("imagePreview").hidden=false;}
  });
  $("publishButton").addEventListener("click",async()=>{
    if(!token){status("Подключение к GitHub потеряно. Подключись заново.","error");return;}
    const slug=$("objectSelect").value, id=ids[slug], button=$("publishButton");
    if(!$("objectTitle").value.trim()){status("Укажи название объекта.","error");return;}
    button.disabled=true;status("Публикую изменения...");
    try{
      const doc=new DOMParser().parseFromString(currentHtml,"text/html");
      doc.querySelector("title").textContent=id+" — "+$("objectTitle").value.trim()+" — Фонд Щелбана";
      doc.querySelector(".detail-heading h1").textContent=$("objectTitle").value.trim();
      const sections=[...doc.querySelectorAll(".detail-data .record-section:not(.record-meta)")];
      [$("generalText").value,$("anomalyText").value,$("containmentText").value].forEach((value,i)=>{sections[i].querySelector("p").textContent=value;});
      const meta=[...doc.querySelectorAll(".record-meta>div b")];
      if(meta[0])meta[0].textContent=$("statusText").value.trim()||"ЧЕРНОВИК";
      if(meta[1])meta[1].textContent=$("departmentText").value.trim()||"АНОМАЛЬНЫЙ ОТДЕЛ";
      if(meta[2])meta[2].textContent=new Date().toLocaleDateString("ru-RU");
      if(currentImage){
        if(currentImage.size>5*1024*1024)throw new Error("Изображение больше 5 МБ. Уменьши файл и попробуй снова.");
        if(!/^image\/(png|jpeg|webp|gif)$/.test(currentImage.type))throw new Error("Поддерживаются только PNG, JPG, WEBP и GIF.");
        const ext=currentImage.type==="image/jpeg"?"jpg":currentImage.type.split("/")[1];
        const imagePath="images/"+slug+"."+ext;
        const bytes=new Uint8Array(await currentImage.arrayBuffer());let binary="";
        for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
        let existing=null;try{existing=await api(imagePath+"?ref="+branch);}catch{}
        const imageData={message:"Update dossier image "+id,content:btoa(binary),branch};
        if(existing?.sha)imageData.sha=existing.sha;
        await api(imagePath,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(imageData)});
        let photo=doc.querySelector(".detail-photo");
        photo.innerHTML='<img class="dossier-image" src="'+imagePath+'" alt="Изображение '+id+'"><p>ИЛЛЮСТРАЦИЯ / '+id+'</p>';
      }
      const updated="<!doctype html>\n"+doc.documentElement.outerHTML;
      const latest=await api(slug+".html?ref="+branch);
      await api(slug+".html",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Update anomaly dossier "+id,content:encode(updated),sha:latest.sha,branch})});
      const registry=await api("anomalies.html?ref="+branch);
      const registryDoc=new DOMParser().parseFromString(decode(registry.content),"text/html");
      const card=[...registryDoc.querySelectorAll(".anomaly-card")].find(a=>a.querySelector(".anomaly-id")?.textContent.trim()===id);
      if(card){
        card.querySelector("h2").textContent=$("objectTitle").value.trim();
        card.querySelector("p").textContent=$("generalText").value.trim().slice(0,150)||"Карточка объекта ожидает заполнения.";
        if(currentImage)card.querySelector(".anomaly-thumb").innerHTML='<img class="registry-image" src="images/'+slug+'.'+(currentImage.type==="image/jpeg"?"jpg":currentImage.type.split("/")[1])+'" alt="">';
        const newRegistry="<!doctype html>\n"+registryDoc.documentElement.outerHTML;
        await api("anomalies.html",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Update anomaly registry entry "+id,content:encode(newRegistry),sha:registry.sha,branch})});
      }
      currentHtml=updated;currentImage=null;$("imageFile").value="";
      status("Изменения опубликованы. GitHub Pages обновит сайт через некоторое время.","success");
    }catch(error){status("Ошибка публикации: "+error.message,"error");}
    finally{button.disabled=false;}
  });
})();