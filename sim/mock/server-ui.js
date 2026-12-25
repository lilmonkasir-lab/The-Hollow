/** Test mock of @minecraft/server-ui: forms are recorded and answered by tests. */
import { mock } from "./server.js";

export const FormCancelationReason = { UserClosed: "userClosed", UserBusy: "userBusy" };

export class ActionFormData {
    constructor() { this._title = ""; this._body = ""; this._buttons = []; }
    title(t) { this._title = t; return this; }
    body(b) { this._body = b; return this; }
    button(text, icon) { this._buttons.push({ text, icon }); return this; }
    show(player) {
        const form = { title: this._title, body: this._body, buttons: this._buttons, player };
        mock.forms.push(form);
        return new Promise((resolve) => {
            // tests call mock.answer(index); default is "closed"
            mock.answer = (index) => resolve({ canceled: false, selection: index });
            mock.closeForm = () => resolve({ canceled: true, cancelationReason: FormCancelationReason.UserClosed });
        });
    }
}
export class MessageFormData {
    constructor() { this._buttons = []; }
    title(t) { this._title = t; return this; }
    body(b) { this._body = b; return this; }
    button1(t) { this._b1 = t; return this; }
    button2(t) { this._b2 = t; return this; }
    show() {
        return new Promise((resolve) => {
            mock.answer = (i) => resolve({ canceled: false, selection: i });
            mock.closeForm = () => resolve({ canceled: true, cancelationReason: FormCancelationReason.UserClosed });
        });
    }
}
