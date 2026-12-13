import "./upcoming.css";
import { interval } from "./booking.ts";
import { type Booking, upcoming } from "./sdk/index.ts";

const dateLabel = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeZone: "UTC" });

function entry(call: Booking) {
  const item = document.createElement("li");
  const time = document.createElement("time");
  time.dateTime = `${call.date}T${call.time}:00+03:00`;
  time.textContent = `${dateLabel.format(new Date(call.date))} · ${interval(call)}`;
  const title = document.createElement("strong");
  title.textContent = call.title;
  const guest = document.createElement("span");
  guest.textContent = call.guest;
  item.append(time, title, guest);
  return item;
}

export function showUpcoming(page: HTMLElement) {
  const section = document.createElement("section");
  section.className = "upcoming";
  section.setAttribute("aria-labelledby", "calls-title");
  section.innerHTML = '<h2 id="calls-title">Предстоящие звонки</h2>';
  const reload = document.createElement("button");
  reload.type = "button";
  reload.textContent = "Обновить";
  const results = document.createElement("div");
  results.setAttribute("aria-live", "polite");
  section.append(reload, results);
  page.append(section);
  async function refresh() {
    reload.disabled = true;
    results.textContent = "Загружаем записи…";
    try {
      const { data } = await upcoming({ throwOnError: true });
      if (!data.length) {
        results.textContent = "Предстоящих звонков пока нет.";
        return;
      }
      const list = document.createElement("ol");
      list.append(...data.map(entry));
      results.replaceChildren(list);
    } catch {
      results.textContent = "Не удалось загрузить записи. Повторите попытку.";
    } finally {
      reload.disabled = false;
    }
  }
  reload.addEventListener("click", refresh);
  refresh();
}
