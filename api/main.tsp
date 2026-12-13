import "@typespec/http";
import "@typespec/openapi3";

using TypeSpec.Http;

@service(#{ title: "Календарь звонков" })
namespace Calendar;

model NewMeeting {
  @minLength(1) @maxLength(80) title: string;
  @minLength(1) @maxLength(400) description: string;
  @minValue(1) @maxValue(540) duration: int32;
}

model Meeting extends NewMeeting {
  id: string;
}
model Day {
  date: string;
  times: string[];
}
model RequestBooking {
  meetingId: string;
  date: string;
  time: string;
  @minLength(1) @maxLength(60) guest: string;
}
model Booking extends RequestBooking {
  id: string;
  title: string;
  duration: int32;
}
model ErrorMessage {
  message: string;
}
@error
model Invalid {
  @statusCode status: 400;
  @body error: ErrorMessage;
}
@error
model Conflict {
  @statusCode status: 409;
  @body error: ErrorMessage;
}

@route("/api/meetings") @get op listMeetings(): Meeting[];
@route("/api/meetings") @post op createMeeting(@body data: NewMeeting):
  | Meeting
  | Invalid;
@route("/api/slots") @get op slots(@query meetingId: string): Day[] | Invalid;
@route("/api/bookings") @post op book(@body data: RequestBooking):
  | Booking
  | Invalid
  | Conflict;
@route("/api/bookings") @get op upcoming(): Booking[];
