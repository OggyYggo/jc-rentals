"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, CreditCard, LoaderCircle, RefreshCw, UserRound, X } from "lucide-react";
import { hasImageSignature, isInAppBrowser } from "@/lib/apply/selfie";
import { MAX_FILE_BYTES } from "@/lib/apply/constants";
import { selfieCopy } from "@/lib/apply/selfie-content";
import { LanguageToggle, useOnboardingLanguage } from "@/components/onboarding/shared";

function Preview({ file, label }: { file: File; label: string }) {
  const [src,setSrc]=useState("");
  useEffect(()=>{const reader=new FileReader();reader.onload=()=>setSrc(String(reader.result??""));reader.readAsDataURL(file);return()=>reader.abort();},[file]);
  return src ? <Image src={src} alt={label} fill unoptimized className="object-contain"/> : <span className="grid h-full place-items-center"><LoaderCircle className="animate-spin"/></span>;
}

export function SelfieCapture({ file, onChange, disabled = false }: { file: File | null; onChange: (file: File | null) => void; disabled?: boolean }) {
  const language=useOnboardingLanguage();const copy=selfieCopy[language];
  const dialog=useRef<HTMLDialogElement>(null);const video=useRef<HTMLVideoElement>(null);const fileInput=useRef<HTMLInputElement>(null);const takeButton=useRef<HTMLButtonElement>(null);const stream=useRef<MediaStream|null>(null);const request=useRef(0);const mounted=useRef(true);const timeout=useRef<ReturnType<typeof setTimeout>|null>(null);
  const [mode,setMode]=useState<"opening"|"live"|"check">("opening");const [captured,setCaptured]=useState<File|null>(null);const [blocked,setBlocked]=useState<"camera"|"in-app"|"permission"|"busy"|"secure"|null>(null);const [photoError,setPhotoError]=useState("");
  function stopStream(){stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(video.current)video.current.srcObject=null;}
  const closeCamera=useCallback(()=>{request.current++;if(timeout.current)clearTimeout(timeout.current);stopStream();if(dialog.current?.open)dialog.current.close();},[]);
  useEffect(()=>{if(mode==="live")takeButton.current?.focus();},[mode]);
  useEffect(()=>{mounted.current=true;const onVisibility=()=>{if(document.hidden&&(stream.current||dialog.current?.open)){closeCamera();setBlocked("camera");}};document.addEventListener("visibilitychange",onVisibility);return()=>{document.removeEventListener("visibilitychange",onVisibility);mounted.current=false;if(timeout.current)clearTimeout(timeout.current);stream.current?.getTracks().forEach(track=>track.stop());};},[closeCamera]);

  async function openCamera(force=false){
    setPhotoError("");setBlocked(null);
    const standalone=window.matchMedia("(display-mode: standalone)").matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
    if(!force&&!standalone&&isInAppBrowser(navigator.userAgent)){setBlocked("in-app");return;}
    const current=++request.current;if(timeout.current)clearTimeout(timeout.current);
    setMode("opening");
    try{
      if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){setBlocked("secure");return;}
      const cameraDialog=dialog.current;
      if(!cameraDialog)throw new Error("Camera dialog is unavailable.");
      if(!cameraDialog.open)cameraDialog.showModal();
      timeout.current=setTimeout(()=>{if(request.current===current){request.current++;stopStream();if(dialog.current?.open)dialog.current.close();setBlocked("camera");}},8000);
      const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:960}},audio:false});
      if(!mounted.current||request.current!==current){next.getTracks().forEach(track=>track.stop());return;}
      stream.current=next;
      const preview=video.current;
      if(!preview)throw new Error("Camera preview is unavailable.");
      preview.srcObject=next;
      await preview.play();
      if(!mounted.current||request.current!==current)return;
      if(timeout.current)clearTimeout(timeout.current);
      setMode("live");
    }
    catch(error){if(request.current===current){if(timeout.current)clearTimeout(timeout.current);closeCamera();const name=error instanceof DOMException?error.name:"";setBlocked(name==="NotAllowedError"?"permission":name==="NotReadableError"?"busy":name==="SecurityError"?"secure":"camera");}}
  }
  async function resizePhoto(input:Blob){
    const bitmap=await createImageBitmap(input);const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const context=canvas.getContext("2d");if(!context){bitmap.close();throw new Error("Canvas unavailable");}context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const jpeg=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("JPEG encoding failed")),"image/jpeg",.85));if(jpeg.size>MAX_FILE_BYTES)throw new Error("Photo is larger than 5 MB");const bytes=new Uint8Array(await jpeg.slice(0,12).arrayBuffer());if(!hasImageSignature("image/jpeg",bytes))throw new Error("Invalid JPEG");return new File([jpeg],"selfie-id.jpg",{type:"image/jpeg"});
  }
  async function capture(){const element=video.current;if(!element?.videoWidth||!element.videoHeight)return;const canvas=document.createElement("canvas");const scale=Math.min(1,1280/Math.max(element.videoWidth,element.videoHeight));canvas.width=Math.max(1,Math.round(element.videoWidth*scale));canvas.height=Math.max(1,Math.round(element.videoHeight*scale));const context=canvas.getContext("2d");if(!context){setPhotoError(copy.photoError);closeCamera();return;}context.drawImage(element,0,0,canvas.width,canvas.height);stopStream();try{const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Capture failed")),"image/jpeg",.85));if(blob.size>MAX_FILE_BYTES)throw new Error("Photo is larger than 5 MB");const bytes=new Uint8Array(await blob.slice(0,12).arrayBuffer());if(!hasImageSignature("image/jpeg",bytes))throw new Error("Invalid JPEG");setCaptured(new File([blob],"selfie-id.jpg",{type:"image/jpeg"}));setMode("check");}catch{setPhotoError(copy.photoError);closeCamera();}}
  async function choosePhonePhoto(selected:File|null){if(!selected)return;setPhotoError("");try{const resized=await resizePhoto(selected);onChange(resized);setBlocked(null);}catch{setPhotoError(copy.photoError);}if(fileInput.current)fileInput.current.value="";}
  function usePhoto(){if(captured){onChange(captured);setCaptured(null);setBlocked(null);closeCamera();}}
  function cancelDialog(){setCaptured(null);closeCamera();}
  const issue=blocked;
  return <section id="upload-selfie_id" tabIndex={-1} className="space-y-4 outline-none" aria-labelledby="selfie-title">
    <div className="flex justify-end"><LanguageToggle language={language}/></div>
    <div className="grid gap-4 rounded-2xl border border-[#D6E6F7] bg-[#F3F9FF] p-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <div><h2 id="selfie-title" className="font-heading text-xl font-bold text-[#0F2342]">{copy.title}</h2><p className="mt-2 text-base leading-6 text-[#5B6F89]">{copy.intro}</p>
        <ul className="mt-3 space-y-2 text-base text-[#0F2342]">{[copy.goodLight,copy.inView,copy.readable].map(text=><li key={text} className="flex items-start gap-2"><Check size={19} className="mt-0.5 shrink-0 text-[#12703A]"/>{text}</li>)}</ul></div>
      <div aria-hidden="true" className="mx-auto flex h-28 w-full max-w-48 items-center justify-center gap-2 rounded-2xl bg-white text-[#0A47B1] sm:w-44"><span className="grid size-16 place-items-center rounded-full bg-[#EAF4FF]"><UserRound size={36}/></span><CreditCard size={42}/></div>
    </div>
    {file?<div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white p-3"><div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F3F9FF]"><Preview file={file} label={copy.added}/></div><div className="min-w-0 flex-1"><p className="font-semibold text-[#12703A]">{copy.added}</p><p className="truncate text-sm text-[#5B6F89]">{file.name}</p></div><button type="button" disabled={disabled} onClick={()=>{onChange(null);setBlocked(null);void openCamera();}} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 font-semibold text-[#0A47B1] underline disabled:opacity-50"><RefreshCw size={16}/>{copy.retake}</button></div>
      : <><button type="button" disabled={disabled} onClick={()=>void openCamera()} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0A47B1] px-5 text-base font-bold text-white hover:bg-[#0A3D91] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1] disabled:opacity-60"><Camera size={19}/>{copy.open}</button>
        <input ref={fileInput} type="file" accept="image/*" capture="user" className="sr-only" aria-label={copy.phoneCamera} disabled={disabled} onChange={event=>void choosePhonePhoto(event.currentTarget.files?.[0]??null)}/>
        <button type="button" disabled={disabled} onClick={()=>fileInput.current?.click()} className="inline-flex min-h-11 items-center px-2 text-base font-semibold text-[#0A47B1] underline">{copy.phoneCamera}</button>
      </>}
    {issue&&<section role="alert" className="space-y-3 rounded-2xl border border-amber-200 bg-[#FFF8E8] p-4 text-base text-[#0F2342]"><h3 className="font-heading text-lg font-bold text-[#8A5A00]">{copy.blocked}</h3><p>{blocked==="permission"?copy.permissionBlocked:blocked==="busy"?copy.busyBlocked:blocked==="secure"||blocked==="in-app"?copy.secureBlocked:copy.blockedText}</p><ol className="list-decimal space-y-1 pl-5">{copy.help.map(line=><li key={line}>{line}</li>)}</ol><div className="flex flex-wrap gap-2"><button type="button" disabled={disabled} onClick={()=>void openCamera(true)} className="min-h-11 rounded-full bg-[#0A47B1] px-4 font-semibold text-white">{copy.tryAgain}</button><button type="button" disabled={disabled} onClick={()=>fileInput.current?.click()} className="min-h-11 rounded-full border border-[#0A47B1] px-4 font-semibold text-[#0A47B1]">{copy.phoneCamera}</button></div><p className="text-sm text-[#5B6F89]">{copy.saved}</p></section>}
    {photoError&&<p role="alert" className="text-sm font-medium text-red-700">{photoError}</p>}
    <p className="text-sm leading-5 text-[#5B6F89]">{copy.note}</p><p className="rounded-xl bg-[#EAF4FF] p-3 text-sm leading-5 text-[#0F2342]">{copy.privacy}</p>
    <dialog ref={dialog} aria-label={copy.overlayTitle} onCancel={event=>{event.preventDefault();cancelDialog();}} onClose={stopStream} className="m-0 h-[100dvh] max-h-none w-screen max-w-none bg-[#06152B] p-0 text-white backdrop:bg-black/80 sm:m-auto sm:h-auto sm:max-h-[94dvh] sm:w-[min(480px,calc(100vw-2rem))] sm:rounded-3xl">
      <div className="flex h-full min-h-[100dvh] flex-col sm:min-h-0 sm:rounded-3xl">
        <header className="flex min-h-14 items-center justify-between px-4 pt-[env(safe-area-inset-top)] sm:pt-2"><button type="button" onClick={cancelDialog} className="inline-flex min-h-11 items-center gap-1 px-2 text-base font-semibold"><X size={18}/>{copy.cancel}</button><h2 className="font-heading text-lg font-bold">{copy.overlayTitle}</h2><span className="w-16"/></header>
        <div className="relative mx-3 mt-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-3xl bg-black sm:aspect-[3/4] sm:flex-none">
          {mode!=="check"&&<video ref={video} autoPlay playsInline muted aria-label={copy.overlayTitle} className="absolute inset-0 h-full w-full scale-x-[-1] object-cover"/>}
          {mode==="opening"&&<div role="status" className="absolute inset-0 grid place-items-center bg-black/50"><span className="flex items-center gap-2 text-base"><LoaderCircle className="animate-spin"/>{copy.loading}</span></div>}
          {mode==="check"&&captured&&<div className="absolute inset-0"><Preview file={captured} label={copy.check}/></div>}
          {mode!=="check"&&<div aria-hidden="true" className="pointer-events-none absolute inset-5 flex flex-col items-center justify-between py-[8%]"><div className="h-[48%] w-[58%] rounded-[50%] border-2 border-dashed border-white/90"/><div className="h-[34%] w-[82%] rounded-2xl border-2 border-dashed border-white/90"/></div>}
        </div>
        <p aria-live="polite" className="px-4 pt-3 text-center text-base">{mode==="check"?copy.check:copy.hint}</p>
        <div className="flex items-center justify-center gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:pb-5">
          {mode==="check"?<><button type="button" onClick={()=>{setCaptured(null);void openCamera(true);}} className="min-h-12 rounded-full border border-white/70 px-5 text-base font-semibold">{copy.retake}</button><button type="button" onClick={usePhoto} className="min-h-12 rounded-full bg-white px-5 text-base font-bold text-[#0A3D91]">{copy.send}</button></>
            :<button ref={takeButton} type="button" disabled={mode!=="live"} aria-label={copy.take} onClick={()=>void capture()} className="grid size-[76px] place-items-center rounded-full border-[5px] border-white bg-[#0A47B1] text-white disabled:opacity-50"><Camera size={30}/></button>}
        </div>
      </div>
    </dialog>
  </section>;
}
