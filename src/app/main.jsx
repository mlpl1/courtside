import { render } from '@solidjs/web';
import VB from '../core.js';
import './fonts.css';
import '../styles.css';

render(() => <div class="app" id="app"><h1 id="appTitle">{VB.t('en', 'title')}</h1></div>, document.body);
