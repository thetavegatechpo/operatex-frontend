import "./MasterDataEnterprise.css";
import React from 'react';
import {Drawer,Btn} from "../ui/Kit.jsx";
import FormGrid from './FormGrid.jsx';
export default function MasterFormModal({show,title='Master Form',fields=[],formData={},setFormData,errors={},saving=false,saveText='Save',updateText='Update',isEdit=false,onSave,onClose,footer}){
 return <Drawer show={show} onClose={onClose} title={`${isEdit?'Edit':'New'} ${title}`} subtitle="Complete the fields below" width={540} footer={footer||<><Btn disabled={saving} onClick={onClose}>Cancel</Btn><Btn variant="solid" disabled={saving} onClick={onSave}>{saving?'Saving...':isEdit?updateText:saveText}</Btn></>}>
 <FormGrid fields={fields} formData={formData} setFormData={setFormData} errors={errors}/>
 </Drawer>;
}
