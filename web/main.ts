import { booking } from "./booking.ts";
import "./style.css";
import { createMeeting, listMeetings, type Meeting } from "./sdk/index.ts";
import { showUpcoming } from "./upcoming.ts";

const app = document.querySelector("main");
if (!app) throw Error("main");
const home = app.innerHTML;

function card(meeting: Meeting) {
  const link = document.createElement("a");
  link.className = "meeting";
  link.href = `#booking/${meeting.id}`;
  const title = document.createElement("h3");
  title.textContent = meeting.title;
  const description = document.createElement("p");
  description.textContent = meeting.description;
  const time = document.createElement("small");
  time.textContent = `${meeting.duration} мин →`;
  link.append(title, description, time);
  return link;
}

async function catalog(container: HTMLElement) {
  container.textContent = "Загружаем типы встреч…";
  try {
    const { data } = await listMeetings({ throwOnError: true });
    if (!data.length) {
      container.textContent =
        "Пока нет типов встреч. Владелец может добавить их в разделе «Мой календарь».";
    } else {
      container.replaceChildren(...data.map(card));
    }
    return data;
  } catch {
    container.textContent = "Не удалось загрузить каталог. Обновите страницу.";
  }
}

function owner(page: HTMLElement) {
  page.innerHTML = `
 <h1>Мой календарь</h1>
 <div class="owner">
 <form id="new-meeting">
   <h2>Новый тип встречи</h2>
   <label>Название<input name="title" maxlength="80" placeholder="Знакомство" required></label>
   <label>Описание<textarea name="description" rows="3" maxlength="400" placeholder="Обсудим задачу" required></textarea></label>
   <label>Длительность (мин)<input name="duration" type="number" min="1" max="540" value="30" required></label>
   <button type="submit">Добавить тип</button>
   <output aria-live="polite"></output>
 </form>
 <section><h2>Типы встреч</h2><div class="catalog"></div></section>
 </div>`;
  const form = page.querySelector("form");
  const list = page.querySelector<HTMLElement>(".catalog");
  const button = form?.querySelector("button");
  const message = form?.querySelector("output");
  if (!form || !list || !button || !message) return;
  const refresh = showUpcoming(page, () => catalog(list));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const values = new FormData(form);
    const body = {
      title: String(values.get("title")).trim(),
      description: String(values.get("description")).trim(),
      duration: Number(values.get("duration")),
    };
    button.disabled = true;
    message.textContent = "";
    try {
      const { data, error } = await createMeeting({ body });
      if (!data) {
        message.textContent = error?.message || "Не удалось сохранить тип встречи.";
        return;
      }
      form.reset();
      message.textContent = `Тип «${data.title}» добавлен`;
      await refresh();
    } catch {
      message.textContent = "Не удалось связаться с сервером.";
    } finally {
      button.disabled = false;
    }
  });
}

function route() {
  if (!app) return;
  if (location.hash === "#owner") return owner(app);
  if (location.hash.startsWith("#booking/")) {
    const container = document.createElement("section");
    app.replaceChildren(container);
    return booking(container, location.hash.slice("#booking/".length));
  }
  if (location.hash === "#booking") {
    app.innerHTML = "<h1>Выберите тип встречи</h1>";
    const list = document.createElement("section");
    list.className = "catalog";
    app.append(list);
    return catalog(list);
  }
  app.innerHTML = home;
}
window.addEventListener("hashchange", route);
route();
