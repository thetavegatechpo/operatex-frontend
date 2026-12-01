import React from 'react';
import {Grid,IconBtn} from "../ui/Kit.jsx";
import {Trash2} from 'lucide-react';
export default function ConfigTable({title='Configuration',columns=[],data=[],loading=false,onDelete}) {
 return <section className="ox-kit-config-table"><h3>{title}</h3><Grid columns={columns} rows={data} loading={loading} actions={onDelete?(row)=><IconBtn title="Delete" tone="danger" onClick={()=>onDelete(row)}><Trash2 size={15}/></IconBtn>:undefined}/></section>;
}
