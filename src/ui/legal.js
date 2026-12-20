// Datenschutzerklärung des Spiels (Menü → Über das Spiel, Startbildschirm unten).
// Kontakt: vorerst über das GitHub-Repository; eine E-Mail-Adresse kann hier ergänzt werden.
import { openModal } from './modals.js';
import { setModalKind } from './uistate.js';

export const CONTACT_URL = 'https://github.com/scholldav-sketch/Epochen/issues';
export const CONTACT_EMAIL = ''; // z. B. 'epochen-spiel@example.org' – bitte eintragen, sobald vorhanden

export function privacyModal() {
  setModalKind('privacy');
  openModal(
    'Datenschutz',
    `<div class="about legal">
<p class="hint">Stand: Dezember 2026</p>
<h3>1. Wer ist verantwortlich?</h3>
<p>Verantwortlich für dieses Spiel ist der Betreiber des GitHub-Kontos <b>scholldav-sketch</b>. Kontakt: über das Projekt auf GitHub (<a href="${CONTACT_URL}" target="_blank" rel="noopener">github.com/scholldav-sketch/Epochen</a>)${CONTACT_EMAIL ? ` oder per E-Mail an <b>${CONTACT_EMAIL}</b>` : ''}.</p>
<h3>2. Kurz zusammengefasst</h3>
<p>Epochen sammelt selbst keine personenbezogenen Daten. Es gibt keine Anmeldung, keine Cookies, kein Tracking, keine Analyse-Werkzeuge und keine Werbung. Schriften, Bilder und Musik werden vom selben Server geladen wie das Spiel – es werden keine Inhalte von Drittanbietern nachgeladen.</p>
<h3>3. Hosting bei GitHub Pages</h3>
<p>Die Web-App wird über GitHub Pages bereitgestellt, einen Dienst der GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. Beim Aufruf verarbeitet GitHub technisch notwendige Daten, insbesondere die IP-Adresse; GitHub speichert die IP-Adresse von Besuchern nach eigenen Angaben aus Sicherheitsgründen. Auf diese Protokolle hat der Betreiber des Spiels keinen Zugriff.</p>
<p>Rechtsgrundlage ist das berechtigte Interesse an einer sicheren und zuverlässigen Bereitstellung des Spiels (Art. 6 Abs. 1 lit. f DSGVO). Dabei können Daten in die USA übermittelt werden. Einzelheiten, auch zu den Garantien für diese Übermittlung, stehen in der <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">Datenschutzerklärung von GitHub</a>.</p>
<h3>4. Speicherung auf deinem Gerät</h3>
<p>Damit das Spiel funktioniert, speichert es Daten <b>nur auf deinem Gerät</b> (im Speicher des Browsers bzw. der App): deine Spielstände, Einstellungen wie Lautstärke, deine Erfolge sowie – bei der installierten Web-App – eine Kopie der Spieldateien, damit Epochen offline läuft. Diese Daten werden nicht an den Betreiber oder an Dritte übertragen.</p>
<p>Du kannst sie jederzeit löschen: einzelne Spielstände unter „Spiel laden“, alles zusammen über die Website-Daten in den Einstellungen deines Browsers oder durch Entfernen der App. Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG (unbedingt erforderliche Speicherung für den von dir gewünschten Dienst).</p>
<h3>5. Sicherungsordner und Dateien</h3>
<p>Wählst du unter „Sicherung“ einen Ordner oder exportierst einen Spielstand als Datei, schreibt das Spiel nur dorthin, wo du es festlegst. Dabei wird nichts übertragen. Den Zugriff auf den Ordner kannst du im Spiel oder in deinem Browser jederzeit beenden.</p>
<h3>6. Aufruf über claude.ai</h3>
<p>Wird das Spiel als Vorschau auf claude.ai geöffnet, gelten dort zusätzlich die Datenschutzbestimmungen von Anthropic.</p>
<h3>7. Deine Rechte</h3>
<p>Du hast nach der DSGVO das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch, soweit personenbezogene Daten verarbeitet werden. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren. Da der Betreiber selbst keine personenbezogenen Daten speichert, richten sich Anfragen zu Server-Protokollen in erster Linie an GitHub.</p>
</div>
<div class="acts"><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}
