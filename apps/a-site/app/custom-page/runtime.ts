// Only bundled runtime code executes; project/import scripts are removed on the server.
const language = document.documentElement.lang;
const index = language === "zh-CN" ? 2 : language === "en" ? 1 : 0;
const copy = {
  submit: ["Enviar", "Submit", "提交"],
  consent: [
    "Acepto el aviso de privacidad",
    "I agree to the privacy notice",
    "同意以上信息采集说明",
  ],
  success: [
    "Información enviada. Gracias.",
    "Your information was submitted. Thank you.",
    "信息已提交，谢谢。",
  ],
  failure: [
    "No se pudo enviar. Revisa los datos e inténtalo de nuevo.",
    "Could not submit. Check your answers and retry.",
    "提交失败，请检查填写内容后重试。",
  ],
};
const text = (key: string) => copy[key][index];
const make = (tag: string, content = "") => {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
};
// Deferred DOM is taken only from the server's frozen publication, never the live category API.
function categoryNodes(scope: ParentNode) {
  scope.querySelectorAll<HTMLDetailsElement>('.qrveo-category-node').forEach(node => {
    if (node.dataset.categoryReady) return;
    node.dataset.categoryReady='1';
    node.addEventListener('toggle', () => {
      const body=node.querySelector<HTMLTemplateElement>(':scope > template[data-category-body]');
      if (!node.open || !body) return;
      body.replaceWith(body.content.cloneNode(true));
      categoryNodes(node);
      categoryMore(node);
    });
    categoryMore(node);
  });
}
function categoryMore(node: HTMLElement) {
  const button=node.querySelector<HTMLButtonElement>(':scope > .qrveo-category-pagination > [data-category-more]');
  if (!button || button.dataset.ready) return;
  button.dataset.ready='1';
  button.onclick=() => {
    const next=node.querySelector<HTMLTemplateElement>(':scope > template[data-category-page]');
    const list=node.querySelector<HTMLElement>(':scope > .qrveo-category-items');
    if (!next || !list) return;
    const first=next.content.querySelector<HTMLElement>('h4');
    if(first) first.tabIndex=-1;
    const fragment=next.content.cloneNode(true) as DocumentFragment;
    const focus=fragment.querySelector<HTMLElement>('h4');
    list.append(fragment);next.remove();
    const count=node.querySelector<HTMLElement>(':scope > .qrveo-category-pagination > [data-category-count]');
    if(count)count.textContent=`${count.dataset.label}: ${list.childElementCount} / ${count.dataset.total}`;
    if(!node.querySelector(':scope > template[data-category-page]')){button.hidden=true;focus?.focus();}
  };
}
categoryNodes(document);
document.querySelectorAll<HTMLElement>('.qrveo-column-embed[data-column-slug]').forEach(slot => {
  const slug=slot.dataset.columnSlug || '';
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(slug)) return;
  const frame=document.createElement('iframe');
  frame.src=`/q/${slug}?embed=1&lang=${encodeURIComponent(language)}`;
  frame.title=slot.dataset.columnTitle || 'Videos';
  frame.loading='lazy';
  frame.allowFullscreen=true;
  frame.className='qrveo-column-frame';
  const link=make('a', ['Abrir canal completo','Open full channel','打开完整专栏'][index]) as HTMLAnchorElement;
  link.href=`/q/${slug}`;link.target='_blank';link.rel='noopener';
  slot.replaceChildren(frame,link);
  window.addEventListener('message', event => {
    if(event.origin!==new URL(frame.src,document.baseURI).origin || event.source!==frame.contentWindow || event.data?.type!=='qrveo-column-height')return;
    const height=Number(event.data.height);
    if(Number.isFinite(height))frame.style.height=Math.max(240,Math.min(4000,height))+'px';
  });
});
let definitions: any = {};
try {
  definitions = JSON.parse(document.body.dataset.forms || "{}");
} catch {}
document.querySelectorAll<HTMLElement>("[data-qrveo-form]").forEach((slot) => {
  const id = slot.dataset.qrveoForm,
    definition = definitions[id];
  if (!definition) return;
  slot.replaceChildren();
  const form = make("form") as HTMLFormElement;
  form.className = "qrveo-form";
  form.append(make("h3", definition.title));
  for (const field of definition.fields) {
    const label = make("label", field.label + (field.required ? " *" : ""));
    let input: any = make(
      field.type === "textarea"
        ? "textarea"
        : field.type === "select"
        ? "select"
        : "input"
    );
    input.name = field.key;
    input.required = field.required;
    if (field.type === "select") {
      const empty = make("option");
      (empty as HTMLOptionElement).value = "";
      input.append(empty);
      for (const value of field.options) input.append(make("option", value));
    } else if (field.type !== "textarea") input.type = field.type;
    input.maxLength =
      { text: 160, textarea: 2000, email: 254, tel: 40, number: 40 }[
        field.type
      ] || 160;
    label.append(input);
    form.append(label);
  }
  const notice = make("label", definition.notice || text("consent"));
  notice.className = "consent";
  const consent = make("input") as HTMLInputElement;
  consent.type = "checkbox";
  consent.required = true;
  notice.prepend(consent);
  form.append(notice);
  const button = make("button", text("submit")) as HTMLButtonElement;
  button.type = "submit";
  const status = make("p");
  status.setAttribute("role", "status");
  form.append(button, status);
  slot.append(form);
  let requestId = crypto.randomUUID(),
    pending = false;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    pending = true;
    button.disabled = true;
    try {
      const answers = Object.fromEntries(
        definition.fields.map((field: any) => [
          field.key,
          (form.elements.namedItem(field.key) as HTMLInputElement).value,
        ])
      );
      const response = await fetch(
        `/api/public/${document.body.dataset.qrveoSlug}/design-response`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            form_id: id,
            revision_id: document.body.dataset.revision,
            request_id: requestId,
            answers,
            consent: consent.checked,
          }),
        }
      );
      if (!response.ok) throw Error();
      status.textContent = text("success");
      form.reset();
      requestId = crypto.randomUUID();
    } catch {
      status.textContent = text("failure");
    } finally {
      pending = false;
      button.disabled = false;
    }
  };
});

// Local HTML5 player for the source stories/carousel/grid/floating layouts.
// No private player SDK or external service is needed for these uploaded files.
document
  .querySelectorAll<HTMLElement>("[data-cp-video-widget]")
  .forEach((root) => {
    const clips = Array.from(
      root.querySelectorAll<HTMLElement>(".cp-vw__clip[data-qrveo-video]")
    );
    clips.forEach((clip, start) => {
      const launch = () => {
        const dialog = document.createElement("dialog");
        dialog.className = "qrveo-video-dialog";
        const player = document.createElement("video");
        player.controls = true;
        player.playsInline = true;
        const toolbar = make("div");
        toolbar.className = "qrveo-player-actions";
        let current = start;
        const play = (offset: number) => {
          current = (current + offset + clips.length) % clips.length;
          const source=clips[current].querySelector("video")!;
          player.src = source.src;
          player.muted=source.muted;player.loop=source.loop;
          for(const attribute of ['data-qrveo-video-options','controlslist','poster']){
            if(source.hasAttribute(attribute))player.setAttribute(attribute,source.getAttribute(attribute)!);else player.removeAttribute(attribute);
          }
          player.replaceChildren(...Array.from(source.querySelectorAll('track')).map(track=>track.cloneNode(true)));
          player.play().catch(() => {});
        };
        const close = make("button", ["Cerrar", "Close", "关闭"][index]);
        close.onclick = () => dialog.close();
        const prev = make("button", ["Anterior", "Previous", "上一个"][index]);
        prev.onclick = () => play(-1);
        const next = make("button", ["Siguiente", "Next", "下一个"][index]);
        next.onclick = () => play(1);
        toolbar.append(close);
        if (clips.length > 1) toolbar.append(prev, next);
        dialog.append(player, toolbar);
        document.body.append(dialog);
        dialog.addEventListener(
          "close",
          () => {
            player.pause();
            dialog.remove();
            clip.focus();
          },
          { once: true }
        );
        dialog.addEventListener("click", (event) => {
          if (event.target === dialog) dialog.close();
        });
        player.onended = () => {
          if (
            root.dataset.cpVideoWidget === "stories" &&
            current < clips.length - 1
          )
            play(1);
        };
        dialog.showModal();
        play(0);
      };
      clip.tabIndex = 0;
      clip.setAttribute("role", "button");
      clip.setAttribute(
        "aria-label",
        ["Reproducir video", "Play video", "播放视频"][index]
      );
      clip.addEventListener("click", launch);
      clip.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          launch();
        }
      });
    });
  });
