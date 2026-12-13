import "./upcoming.css";
import { interval } from "./booking.ts";
import { type Booking, listMeetings, upcoming } from "./sdk/index.ts";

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
  const label = document.createElement("label");
  label.textContent = "Тип встречи";
  const filter = document.createElement("select");
  label.append(filter);
  const results = document.createElement("div");
  results.setAttribute("aria-live", "polite");
  section.append(reload, label, results);
  page.append(section);
  let calls: Booking[] = [];
  function render() {
    if (!calls.length) {
      results.textContent = "Предстоящих звонков пока нет.";
      return;
    }
    const selected = filter.value;
    const visible = selected ? calls.filter((call) => call.meetingId === selected) : calls;
    if (!visible.length) {
      results.textContent = "Для этого типа встреч пока нет звонков.";
      return;
    }
    const list = document.createElement("ol");
    list.append(...visible.map(entry));
    results.replaceChildren(list);
  }

  async function refresh() {
    filter.disabled = true;
    reload.disabled = true;
    results.textContent = "Загружаем записи…";
    try {
      const [catalog, bookings] = await Promise.all([
        listMeetings({ throwOnError: true }),
        upcoming({ throwOnError: true }),
      ]);
      const selected = filter.value;
      filter.replaceChildren(
        new Option("Все типы", ""),
        ...catalog.data.map(
          ({ title, duration, id }) =>
            new Option(`${title} · ${duration} мин`, id, false, id === selected),
        ),
      );
      calls = bookings.data;
      filter.disabled = false;
      render();
    } catch {
      results.textContent = "Не удалось загрузить записи. Повторите попытку.";
    } finally {
      reload.disabled = false;
    }
  }
  filter.addEventListener("change", render);
  reload.addEventListener("click", refresh);
  refresh();
}
