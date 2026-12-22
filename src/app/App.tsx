import { Component, type ComponentChildren } from 'preact';
import { navigate, useRoute } from './routes';
import {LibraryPage} from '../features/library/LibraryPage';
import {Reader} from '../features/reader/Reader';
import {SettingsPanel} from '../features/settings/SettingsPanel';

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
  if(page==='reader'&&documentId)return <ErrorBoundary><Reader key={documentId} documentId={documentId}/></ErrorBoundary>;
  return <ErrorBoundary><div class="app-shell"><aside class="sidebar"><a class="brand" href="/" onClick={e => { e.preventDefault(); navigate('/'); }}><img src="/icons/icon.svg" width="36" height="36" alt=""/><span>ToolReader</span></a><nav>{[['/', 'Thư viện'], ['/dictionary', 'Từ điển'], ['/settings', 'Cài đặt'], ['/drive', 'Google Drive'], ['/backup', 'Sao lưu']].map(([path, label]) => <a href={path} class={page === (path === '/' ? 'library' : path.slice(1)) ? 'active' : ''} onClick={e => { e.preventDefault(); navigate(path); }}>{label}</a>)}</nav></aside><main class="main-panel">{page==='library'?<LibraryPage/>:page==='settings'?<><header class="page-header"><h1>Cài đặt đọc</h1></header><div class="card" style={{maxWidth:560}}><SettingsPanel globalOnly/></div></>:<div class="empty-state"><h2>{page==='dictionary'?'Từ điển':page==='drive'?'Google Drive':'Sao lưu'}</h2><p>Đang phát triển.</p></div>}</main></div></ErrorBoundary>;
}
