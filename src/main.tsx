import { render } from 'preact';
import { App } from './app/App';
import './app/styles.css';
render(<App />, document.getElementById('app')!);

import { registerPwa } from './pwa/offline-readiness';
import { recoverStages } from './storage/recovery';
void registerPwa().catch(console.error); void recoverStages().catch(console.error);
