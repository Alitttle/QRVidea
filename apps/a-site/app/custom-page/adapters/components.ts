// Keep the source preset markup; replace the private player with local HTML5 media.
export function localMediaPlugin(editor: any) {
  for (const [type, selector, command] of [
    ["polyv-column", ".polyv-column-root", "open-column-dialog"],
    ["polyv-category", ".cp-category-root", "open-category-dialog"],
    ["polyv-viewer-form", ".cp-viewer-form", "open-viewer-form-dialog"],
  ]) {
    editor.DomComponents.addType(type, {
      isComponent: (node: HTMLElement) => node?.matches?.(selector),
      model: { defaults: { tagName: "section", droppable: false } },
      view: {
        events: { dblclick: "choose" },
        choose(event: MouseEvent) {
          event.preventDefault();
          event.stopPropagation();
          editor.select(this.model);
          editor.runCommand(command, { component: this.model });
        },
      },
    });
  }
  editor.DomComponents.addType("polyv-video", {
    isComponent: (node: HTMLElement) =>
      node?.classList?.contains("polyv-video-wrapper"),
    model: {
      defaults: {
        tagName: "div",
        attributes: {
          class: "polyv-video-wrapper",
          "data-gjs-type": "polyv-video",
        },
        droppable: false,
      },
    },
    view: {
      events: { dblclick: "choose" },
      choose(event: MouseEvent) {
        event.preventDefault();
        event.stopPropagation();
        editor.runCommand("open-material-dialog", {
          type: "video",
          component: this.model,
        });
      },
    },
  });
  editor.DomComponents.addType("page-container", {
    isComponent: (node: HTMLElement) => node?.hasAttribute?.("data-page-id"),
    model: {
      defaults: {
        tagName: "section",
        draggable: false,
        removable: false,
        copyable: false,
      },
    },
  });
}
