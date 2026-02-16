const { parse, addDays, addHours } = require('date-fns');

function parseDeadline(input) {
  if (!input) return null;
  
  const trimmed = input.trim().toLowerCase();

  // "today" / "tomorrow"
  if (trimmed === 'today') return new Date().toISOString();
  if (trimmed === 'tomorrow') return addDays(new Date(), 1).toISOString();

  // Relative: "3 days", "3d", "in 3 days"
  const daysMatch = trimmed.match(/(?:in\s+)?(\d+)\s*d(?:ays?)?/i);
  if (daysMatch) {
    const n = parseInt(daysMatch[1], 10);
    if (n > 0 && n <= 365) return addDays(new Date(), n).toISOString();
  }
  
  // Relative: "2 weeks", "2w", "in 2 weeks"
  const weeksMatch = trimmed.match(/(?:in\s+)?(\d+)\s*w(?:eeks?)?/i);
  if (weeksMatch) {
    const n = parseInt(weeksMatch[1], 10);
    if (n > 0 && n <= 52) return addDays(new Date(), n * 7).toISOString();
  }

  // Relative: "2 hours", "2h"
  const hoursMatch = trimmed.match(/(?:in\s+)?(\d+)\s*h(?:ours?)?/i);
  if (hoursMatch) {
    const n = parseInt(hoursMatch[1], 10);
    if (n > 0 && n <= 720) return addHours(new Date(), n).toISOString();
  }

  // Relative: "1 month", "2 months"
  const monthsMatch = trimmed.match(/(?:in\s+)?(\d+)\s*months?/i);
  if (monthsMatch) {
    const n = parseInt(monthsMatch[1], 10);
    if (n > 0 && n <= 12) return addDays(new Date(), n * 30).toISOString();
  }
  
  // Absolute: yyyy-MM-dd
  try {
    const parsed = parse(input.trim(), 'yyyy-MM-dd', new Date());
    if (!isNaN(parsed.getTime())) return parsed.toISOString();
  } catch (e) {}

  // Absolute: MM/dd/yyyy or dd/MM/yyyy
  try {
    const parsed = parse(input.trim(), 'MM/dd/yyyy', new Date());
    if (!isNaN(parsed.getTime())) return parsed.toISOString();
  } catch (e) {}

  // Absolute: "Mar 20" or "March 20"
  try {
    const parsed = parse(input.trim(), 'MMM d', new Date());
    if (!isNaN(parsed.getTime())) return parsed.toISOString();
  } catch (e) {}
  
  return null;
}

// Helper: extract time from strings like "9pm", "9:30pm", "14:00", "2 pm"
function extractTime(str) {
  // "9:30pm", "9:30 pm", "14:30"
  let m = str.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
  if (m) {
    let h = parseInt(m[1]);
    const min = parseInt(m[2]);
    const ap = m[3]?.toLowerCase();
    if (ap === 'pm' && h !== 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { hours: h, minutes: min };
  }
  // "9pm", "9 pm", "9am"
  m = str.match(/(\d{1,2})\s*(am|pm)/i);
  if (m) {
    let h = parseInt(m[1]);
    const ap = m[2].toLowerCase();
    if (ap === 'pm' && h !== 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { hours: h, minutes: 0 };
  }
  return null;
}

function parseMeetingTime(input, durationInput = null) {
  if (!input) return null;
  
  const now = new Date();
  let startTime = null;
  
  const lower = input.trim().toLowerCase();
  
  if (lower === 'now') {
    startTime = now;
  } else if (lower.startsWith('today')) {
    startTime = new Date(now);
    const time = extractTime(lower);
    if (time) {
      startTime.setHours(time.hours, time.minutes, 0, 0);
    }
  } else if (lower.startsWith('tomorrow')) {
    startTime = addDays(new Date(), 1);
    const time = extractTime(lower);
    if (time) {
      startTime.setHours(time.hours, time.minutes, 0, 0);
    } else {
      startTime.setHours(9, 0, 0, 0);
    }
  } else if (lower.match(/^in\s+\d+\s*(h|hour|m|min|d|day)/i)) {
    const hm = lower.match(/in\s+(\d+)\s*(h|hour)/i);
    const mm = lower.match(/in\s+(\d+)\s*(m|min)/i);
    const dm = lower.match(/in\s+(\d+)\s*(d|day)/i);
    if (hm) startTime = addHours(now, parseInt(hm[1]));
    else if (mm) startTime = new Date(now.getTime() + parseInt(mm[1]) * 60000);
    else if (dm) startTime = addDays(now, parseInt(dm[1]));
  } else {
    // Try ISO / standard Date parse
    const parsed = new Date(input);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 2000) {
      startTime = parsed;
    }
    
    // Try "Dec 25 14:30" or "Feb 20 9pm"
    if (!startTime) {
      try {
        const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        const dateMatch = lower.match(/([a-z]+)\s+(\d{1,2})\s*(.*)?/);
        if (dateMatch) {
          const month = monthNames.indexOf(dateMatch[1].slice(0, 3));
          if (month !== -1) {
            startTime = new Date(now.getFullYear(), month, parseInt(dateMatch[2]));
            const rest = dateMatch[3]?.trim();
            if (rest) {
              const time = extractTime(rest);
              if (time) startTime.setHours(time.hours, time.minutes, 0, 0);
            }
          }
        }
      } catch (e) {}
    }

    // Try "2026-02-20 9pm" or "2026-02-20 14:00"
    if (!startTime) {
      try {
        const dtMatch = lower.match(/(\d{4}-\d{2}-\d{2})\s+(.*)/);
        if (dtMatch) {
          const datePart = new Date(dtMatch[1] + 'T00:00:00');
          if (!isNaN(datePart.getTime())) {
            startTime = datePart;
            const time = extractTime(dtMatch[2]);
            if (time) startTime.setHours(time.hours, time.minutes, 0, 0);
          }
        }
      } catch (e) {}
    }
  }
  
  if (!startTime) return null;
  
  // Parse duration
  let durationMinutes = 60;
  if (durationInput) {
    const minMatch = durationInput.match(/(\d+)\s*m/i);
    const hourMatch = durationInput.match(/(\d+)\s*h/i);
    
    if (minMatch) durationMinutes = parseInt(minMatch[1]);
    else if (hourMatch) durationMinutes = parseInt(hourMatch[1]) * 60;
  }
  
  const endTime = new Date(startTime.getTime() + durationMinutes * 60000);
  
  return {
    start_time: startTime.toISOString(),
    end_time: endTime.toISOString()
  };
}

module.exports = { parseDeadline, parseMeetingTime };
