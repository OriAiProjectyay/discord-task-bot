const axios = require('axios');

class WhatsAppIntegration {
  constructor() {
    // WhatsApp Business API configuration
    this.apiUrl = process.env.WHATSAPP_API_URL || 'https://graph.facebook.com/v18.0';
    this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    this.accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    this.enabled = !!(this.phoneNumberId && this.accessToken);
  }

  /**
   * Send meeting reminder to WhatsApp group
   */
  async sendMeetingReminder(groupId, meeting, participants) {
    if (!this.enabled) {
      console.log('WhatsApp integration not configured');
      return false;
    }

    try {
      const message = this.formatMeetingReminder(meeting, participants);
      
      await axios.post(
        `${this.apiUrl}/${this.phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'group',
          to: groupId,
          type: 'text',
          text: { body: message }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log(`✅ WhatsApp reminder sent for meeting #${meeting.id}`);
      return true;

    } catch (error) {
      console.error('❌ WhatsApp send failed:', error.response?.data || error.message);
      return false;
    }
  }

  /**
   * Send message to individual participant
   */
  async sendDirectMessage(phoneNumber, message) {
    if (!this.enabled) {
      console.log('WhatsApp integration not configured');
      return false;
    }

    try {
      await axios.post(
        `${this.apiUrl}/${this.phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phoneNumber,
          type: 'text',
          text: { body: message }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return true;

    } catch (error) {
      console.error('❌ WhatsApp DM failed:', error.response?.data || error.message);
      return false;
    }
  }

  /**
   * Format meeting reminder message
   */
  formatMeetingReminder(meeting, participants) {
    const startTime = new Date(meeting.start_time).toLocaleString('he-IL', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    let message = `📅 *תזכורת: פגישה מתקרבת*\n\n`;
    message += `*${meeting.title}*\n`;
    message += `📆 ${startTime}\n`;
    
    if (meeting.location) {
      message += `📍 ${meeting.location}\n`;
    }
    
    if (meeting.meeting_url) {
      message += `🔗 ${meeting.meeting_url}\n`;
    }
    
    if (meeting.agenda) {
      message += `\n📝 *סדר יום:*\n${meeting.agenda}\n`;
    }

    if (participants && participants.length > 0) {
      message += `\n👥 *משתתפים:*\n`;
      participants.forEach(p => {
        const status = p.rsvp_status === 'accepted' ? '✅' : 
                      p.rsvp_status === 'declined' ? '❌' : 
                      p.rsvp_status === 'tentative' ? '❓' : '⏳';
        message += `${status} ${p.username || p.user_id}\n`;
      });
    }

    message += `\n⏰ *הפגישה מתחילה בעוד 15 דקות!*\n`;
    message += `\n_נשלח אוטומטית מ-Discord Task Bot_ 🤖`;

    return message;
  }

  /**
   * Format simple text message
   */
  formatSimpleMessage(title, content) {
    return `*${title}*\n\n${content}\n\n_נשלח אוטומטית מ-Discord Task Bot_ 🤖`;
  }

  /**
   * Check if WhatsApp is configured
   */
  isConfigured() {
    return this.enabled;
  }
}

module.exports = WhatsAppIntegration;
