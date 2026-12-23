// Сървърните действия на админа ('use server' файлове): всяко получава адрес /admin/act?a=<файл>#<име>.
// React (react-dom) рисува <form action={действие}> като обикновена форма към този адрес ($$FORM_ACTION),
// а в остров (ActionForm) действието става заявка fetch към същия адрес (islands/client.ts).
export function registerActions(file: string, fns: Record<string, unknown>) {
  for (const [name, f] of Object.entries(fns)) {
    if (typeof f !== 'function') continue;
    const fn = f as any;
    const id = `${file}#${name}`;
    fn.$$id = id;
    fn.$$url = '/admin/act?a=' + encodeURIComponent(id);
    fn.$$FORM_ACTION = () => ({ name: '_', action: fn.$$url, method: 'POST', encType: 'multipart/form-data', data: null });
  }
}
