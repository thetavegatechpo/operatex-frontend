import "./MasterDataEnterprise.css";
import React from 'react';
import {Drawer,Btn} from "../ui/Kit.jsx";
import FormGrid from './FormGrid.jsx';
export default function ConfigModal({show,title='Configuration',fields=[],formData={},setFormData,errors={},saving=false,saveText='Save',onClose,onSave,children}){
 return <Drawer show={show} onClose={onClose} title={title} subtitle="Manage configuration records" width={600} level={2} footer={<><Btn onClick={onClose} disabled={saving}>Close</Btn>{onSave&&<Btn variant="solid" onClick={onSave} disabled={saving}>{saving?'Saving...':saveText}</Btn>}</>}>
 {children||<FormGrid fields={fields} formData={formData} setFormData={setFormData} errors={errors}/>}
 </Drawer>;
}
