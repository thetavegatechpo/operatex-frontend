import {PageHead,Btn,Grid,SearchBox,Segmented,StatusPill,IconBtn} from "../../../../shared/ui/Kit.jsx";
import "../../../../shared/components/MasterDataEnterprise.css";

import Table from '../../../../shared/components/SmartTable.jsx';
import React, {
    useEffect,
    useState
} from "react";

import {
    Card,
    Button,
    Row,
    Col,
    Form,
    Spinner
} from "react-bootstrap";

import {
    Plus,
    PencilSquare,
    Trash,
    ArrowClockwise
} from "react-bootstrap-icons";

import stationService from "../api/stationService.js";
import StationModal from "./StationModal.jsx";

const StationMaster = () => {

    // ==========================================
    // STATE
    // ==========================================

    const [stations, setStations] = useState([]);
    const [searchText,setSearchText]=useState("");
    const [statusFilter,setStatusFilter]=useState("ALL");

    const [loading, setLoading] = useState(false);

    const [showModal, setShowModal] = useState(false);

    const [editMode, setEditMode] = useState(false);

    const [selectedStation, setSelectedStation] = useState(null);

    // ==========================================
    // LOAD DATA
    // ==========================================

    useEffect(() => {

        loadStations();

    }, []);

    const loadStations = async () => {

        try {

            setLoading(true);

            const response =
                await stationService.getMaster();

            setStations(
                response.data.data || []
            );

        } catch (err) {

            console.error(err);

            alert("Failed to load stations.");

        } finally {

            setLoading(false);

        }

    };

    // ==========================================
    // ADD
    // ==========================================

    const openAddForm = () => {

        setEditMode(false);

        setSelectedStation(null);

        setShowModal(true);

    };

    // ==========================================
    // EDIT
    // ==========================================

    const openEditForm = (station) => {

        setEditMode(true);

        setSelectedStation(station);

        setShowModal(true);

    };

    // ==========================================
    // DELETE
    // ==========================================

    const handleDelete = async (id) => {

        const ok =
            window.confirm(
                "Are you sure you want to delete this station?"
            );

        if (!ok) return;

        try {

            await stationService.delete(id);

            alert("Station deleted successfully.");

            loadStations();

        } catch (err) {

            console.error(err);

            alert("Delete failed.");

        }

    };

    // ==========================================
    // SAVE
    // ==========================================

    const handleSave = async (formData) => {

        try {

            if (editMode) {

                await stationService.update(

                    selectedStation.station_id,

                    formData

                );

                alert("Station updated successfully.");

            } else {

                await stationService.create(

                    formData

                );

                alert("Station created successfully.");

            }

            setShowModal(false);

            loadStations();

        } catch (err) {

            console.error(err);

            alert(

                err.response?.data?.message ||

                "Unable to save station."

            );

        }

    };    // ==========================================
    // JSX
    // ==========================================

    return (

        <>

<div className="container-fluid ox-master-scope">

            <PageHead crumb="MASTER DATA" title="Station Master" subtitle="Manage stations and their line assignments">
                <Btn onClick={loadStations}><ArrowClockwise/> Refresh</Btn>
                <Btn variant="solid" onClick={openAddForm}><Plus/> Add Station</Btn>
            </PageHead>
            <div className="ox-kit-toolbar">
                <Segmented value={statusFilter} onChange={setStatusFilter} options={[{value:'ACTIVE',label:'Active'},{value:'INACTIVE',label:'Inactive'},{value:'ALL',label:'All'}]}/>
                <SearchBox value={searchText} onChange={setSearchText} placeholder="Search station or line"/>
            </div>
            <div className="ox-kit-table">
              <Grid loading={loading} empty="No stations found" rowKey="station_id" rows={stations.filter(item=>(statusFilter==='ALL'||String(item.status).toUpperCase()===statusFilter)&&[item.station_no,item.station_name,item.station_type,item.line_name].some(v=>String(v??'').toLowerCase().includes(searchText.toLowerCase())))}
                columns={[{key:'station_no',label:'Station No'},{key:'station_name',label:'Station Name'},{key:'station_type',label:'Station Type'},{key:'line_name',label:'Line'},{key:'status',label:'Status',render:item=><StatusPill status={item.status}/>}]}
                actions={item=><><IconBtn title="Edit" onClick={()=>openEditForm(item)}><PencilSquare/></IconBtn><IconBtn title="Delete" tone="danger" onClick={()=>handleDelete(item.station_id)}><Trash/></IconBtn></>}/>


            </div>

            <StationModal

                show={showModal}

                onHide={() =>
                    setShowModal(false)
                }

                onSave={handleSave}

                editMode={editMode}

                station={selectedStation}

            />

        </div>
</>

    );

};

export default StationMaster;
