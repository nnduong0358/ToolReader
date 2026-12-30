import { Component, type ComponentChildren } from 'preact';
import {useEffect} from 'preact/hooks';
import { navigate, useRoute } from './routes';
import {LibraryPage} from '../features/library/LibraryPage';
import {Reader} from '../features/reader/Reader';
import {SettingsPanel} from '../features/settings/SettingsPanel';
import {DictionaryPage} from '../features/dictionary/DictionaryPage';
import {lazy,Suspense} from 'preact/compat';
const DrivePage=lazy(()=>import('../features/drive/DrivePage').then(m=>({default:m.DrivePage})));
const BackupPage=lazy(()=>import('../features/backup/BackupPage').then(m=>({default:m.BackupPage})));

export class ErrorBoundary extends Component<{ children: ComponentChildren }, { error?: Error }> {
  state: { error?: Error } = {};
  componentDidCatch(error: Error) { this.setState({ error }); }
  render() {
    if (this.state.error) return <main class="error-screen"><h1>Không thể mở trang</h1><p>{this.state.error.message}</p><button onClick={() => location.assign('/')}>Về thư viện</button></main>;
    return this.props.children;
  }
}
export function App() {
  const { page,documentId } = useRoute();
  useEffect(()=>{let stop:(()=>void)|undefined;let disposed=false;const start=()=>{if(stop)return;void import('../sync/foreground-sync').then(module=>{if(!disposed&&!stop)stop=module.startForegroundSync();});};window.addEventListener('toolreader-drive-connected',start);
  void import('../sync/auth').then(async auth=>{
   if(disposed)return;
   const account=await auth.restoreDrive();
   if(!account||disposed||!navigator.onLine)return;
   const {syncLibrary}=await import('../sync/foreground-sync');
   await syncLibrary(account,undefined,'background').catch(()=>{}); // Errors are shown on the Drive page.
  });
  return()=>{disposed=true;stop?.();window.removeEventListener('toolreader-drive-connected',start);};},[]);
  if(page==='reader'&&documentId)return <ErrorBoundary><Reader key={documentId} documentId={documentId}/></ErrorBoundary>;
  return <ErrorBoundary><div class="app-shell"><aside class="sidebar"><a class="brand" href="/" onClick={e => { e.preventDefault(); navigate('/'); }}><img src="/icons/icon.svg" width="36" height="36" alt=""/><span>ToolReader</span></a><nav>{[['/', 'Thư viện'], ['/dictionary', 'Từ điển'], ['/settings', 'Cài đặt'], ['/drive', 'Google Drive'], ['/backup', 'Sao lưu']].map(([path, label]) => <a href={path} class={page === (path === '/' ? 'library' : path.slice(1)) ? 'active' : ''} onClick={e => { e.preventDefault(); navigate(path); }}>{label}</a>)}</nav></aside><main class="main-panel">{page==='library'?<LibraryPage/>:page==='settings'?<><header class="page-header"><h1>Cài đặt đọc</h1></header><div class="card" style={{maxWidth:560}}><SettingsPanel globalOnly/></div></>:page==='dictionary'?<DictionaryPage documentId={new URLSearchParams(location.search).get('document')??undefined}/>:page==='drive'?<Suspense fallback={<p>Đang mở Google Drive…</p>}><DrivePage/></Suspense>:<Suspense fallback={<p>Đang mở sao lưu…</p>}><BackupPage/></Suspense>}</main></div></ErrorBoundary>;
}
