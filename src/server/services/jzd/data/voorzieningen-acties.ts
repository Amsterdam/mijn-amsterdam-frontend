import { logger } from '../../../logging.ts';
import { parseVoorzieningenCsv } from '../jzd-voorzieningen-acties-parser.ts';

// Keep the tab-separated source easy to copy to and from a spreadsheet.
export const jzdVoorzieningenActiesCsvData = `
Identificatie	Voorzieningsoortcode	Leveringsvorm	maActies	maCategorie
16801	MAO		stopzetten-niet-via-formulier	B-WMO
16801	MAO	PGB	stopzetten	C-02
16801	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16802	MAO		stopzetten-niet-via-formulier	B-WMO
16802	MAO	PGB	stopzetten	C-02
16802	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16803	MAO		stopzetten-niet-via-formulier	B-WMO
16803	MAO	PGB	stopzetten	C-02
16803	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16804	MAO		stopzetten-niet-via-formulier	B-WMO
16804	MAO	PGB	stopzetten	C-02
16804	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16805	MAO		stopzetten-niet-via-formulier	B-WMO
16805	MAO	PGB	stopzetten	C-02
16805	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16806	MAO		stopzetten-niet-via-formulier	B-WMO
16806	MAO	PGB	stopzetten	C-02
16806	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16807	MAO		stopzetten-niet-via-formulier	B-WMO
16807	MAO	PGB	stopzetten	C-02
16807	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16808	MAO		stopzetten-niet-via-formulier	B-WMO
16808	MAO	PGB	stopzetten	C-02
16808	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16809	MAO		stopzetten-niet-via-formulier	B-WMO
16809	MAO	PGB	stopzetten	C-02
16809	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16810	MAO		stopzetten-niet-via-formulier	B-WMO
16810	MAO	PGB	stopzetten	C-02
16810	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16811	MAO		stopzetten-niet-via-formulier	B-WMO
16811	MAO	PGB	stopzetten	C-02
16811	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16812	MAO		stopzetten-niet-via-formulier	B-WMO
16812	MAO	PGB	stopzetten	C-02
16812	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16813	MAO		stopzetten-niet-via-formulier	B-WMO
16813	MAO	PGB	stopzetten	C-02
16813	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16814	MAO		stopzetten-niet-via-formulier	B-WMO
16814	MAO	PGB	stopzetten	C-02
16814	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16815	MAO		stopzetten-niet-via-formulier	B-WMO
16815	MAO	PGB	stopzetten	C-02
16815	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16816	MAO		stopzetten-niet-via-formulier	B-WMO
16816	MAO	PGB	stopzetten	C-02
16816	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16825	MAO		stopzetten-niet-via-formulier	B-WMO
16825	MAO	PGB	stopzetten	C-02
16825	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16835	MAO		stopzetten-niet-via-formulier	B-WMO
16835	MAO	PGB	stopzetten	C-02
16835	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168BG	MAO		stopzetten-niet-via-formulier	B-WMO
168BG	MAO	PGB	stopzetten	C-02
168BG	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168GA	MAO		stopzetten-niet-via-formulier	B-WMO
168GA	MAO	PGB	stopzetten	C-02
168GA	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168GG	MAO		stopzetten-niet-via-formulier	B-WMO
168GG	MAO	PGB	stopzetten	C-02
168GG	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168GO	MAO		stopzetten-niet-via-formulier	B-WMO
168GO	MAO	PGB	stopzetten	C-02
168GO	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168IB	MAO		stopzetten-niet-via-formulier	B-WMO
168IB	MAO	PGB	stopzetten	C-02
168IB	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168TO	MAO		stopzetten-niet-via-formulier	B-WMO
168TO	MAO	PGB	stopzetten	C-02
168TO	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168WA	MAO		stopzetten-niet-via-formulier	B-WMO
168WA	MAO	PGB	stopzetten	C-02
168WA	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168WB	MAO		stopzetten-niet-via-formulier	B-WMO
168WB	MAO	PGB	stopzetten	C-02
168WB	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
168WC	MAO		stopzetten-niet-via-formulier	B-WMO
168WC	MAO	PGB	stopzetten	C-02
168WC	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
02A02	AWBG	PGB	stopzetten	C-02
02A02	AWBG	ZIN	stopzetten-niet-via-formulier	B-WMO
02A02	AWBG		stopzetten-niet-via-formulier	B-WMO
02834	AO4	PGB	stopzetten	C-02
02834	AO4	ZIN	stopzetten-niet-via-formulier	B-WMO
02834	AO4		stopzetten-niet-via-formulier	B-WMO
02833	AO4	PGB	stopzetten	C-02
02833	AO4	ZIN	stopzetten-niet-via-formulier	B-WMO
02833	AO4		stopzetten-niet-via-formulier	B-WMO
02831	AO4	PGB	stopzetten	C-02
02831	AO4	ZIN	stopzetten-niet-via-formulier	B-WMO
02831	AO4		stopzetten-niet-via-formulier	B-WMO
02832	AO4	PGB	stopzetten	C-02
02832	AO4	ZIN	stopzetten-niet-via-formulier	B-WMO
02832	AO4		stopzetten-niet-via-formulier	B-WMO
02835	AO4	PGB	stopzetten	C-02
02835	AO4	ZIN	stopzetten-niet-via-formulier	B-WMO
02835	AO4		stopzetten-niet-via-formulier	B-WMO
02824	AO2	PGB	stopzetten	C-02
02824	AO2	ZIN	stopzetten-niet-via-formulier	B-WMO
02824	AO2		stopzetten-niet-via-formulier	B-WMO
02823	AO2	PGB	stopzetten	C-02
02823	AO2	ZIN	stopzetten-niet-via-formulier	B-WMO
02823	AO2		stopzetten-niet-via-formulier	B-WMO
02821	AO2	PGB	stopzetten	C-02
02821	AO2	ZIN	stopzetten-niet-via-formulier	B-WMO
02821	AO2		stopzetten-niet-via-formulier	B-WMO
02822	AO2	PGB	stopzetten	C-02
02822	AO2	ZIN	stopzetten-niet-via-formulier	B-WMO
02822	AO2		stopzetten-niet-via-formulier	B-WMO
02825	AO2	PGB	stopzetten	C-02
02825	AO2	ZIN	stopzetten-niet-via-formulier	B-WMO
02825	AO2		stopzetten-niet-via-formulier	B-WMO
02829	AO3	PGB	stopzetten	C-02
02829	AO3	ZIN	stopzetten-niet-via-formulier	B-WMO
02829	AO3		stopzetten-niet-via-formulier	B-WMO
02828	AO3	PGB	stopzetten	C-02
02828	AO3	ZIN	stopzetten-niet-via-formulier	B-WMO
02828	AO3		stopzetten-niet-via-formulier	B-WMO
02826	AO3	PGB	stopzetten	C-02
02826	AO3	ZIN	stopzetten-niet-via-formulier	B-WMO
02826	AO3		stopzetten-niet-via-formulier	B-WMO
02827	AO3	PGB	stopzetten	C-02
02827	AO3	ZIN	stopzetten-niet-via-formulier	B-WMO
02827	AO3		stopzetten-niet-via-formulier	B-WMO
02830	AO3	PGB	stopzetten	C-02
02830	AO3	ZIN	stopzetten-niet-via-formulier	B-WMO
02830	AO3		stopzetten-niet-via-formulier	B-WMO
02819	AO1	PGB	stopzetten	C-02
02819	AO1	ZIN	stopzetten-niet-via-formulier	B-WMO
02819	AO1		stopzetten-niet-via-formulier	B-WMO
02818	AO1	PGB	stopzetten	C-02
02818	AO1	ZIN	stopzetten-niet-via-formulier	B-WMO
02818	AO1		stopzetten-niet-via-formulier	B-WMO
02816	AO1	PGB	stopzetten	C-02
02816	AO1	ZIN	stopzetten-niet-via-formulier	B-WMO
02816	AO1		stopzetten-niet-via-formulier	B-WMO
02817	AO1	PGB	stopzetten	C-02
02817	AO1	ZIN	stopzetten-niet-via-formulier	B-WMO
02817	AO1		stopzetten-niet-via-formulier	B-WMO
02820	AO1	PGB	stopzetten	C-02
02820	AO1	ZIN	stopzetten-niet-via-formulier	B-WMO
02820	AO1		stopzetten-niet-via-formulier	B-WMO
12H50	OVE	PGB	stopzetten	D-02
12H50	OVE	ZIN	stopzetten	D-01
12H50	OVE
02A13	AO5	PGB	stopzetten	C-02
02A13	AO5	ZIN	stopzetten-niet-via-formulier	B-WMO
02A13	AO5		stopzetten-niet-via-formulier	B-WMO
16901	MAO		stopzetten-niet-via-formulier	B-WMO
16901	MAO	PGB	stopzetten	C-02
16901	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16904	MAO		stopzetten-niet-via-formulier	B-WMO
16904	MAO	PGB	stopzetten	C-02
16904	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16902	MAO		stopzetten-niet-via-formulier	B-WMO
16902	MAO	PGB	stopzetten	C-02
16902	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16905	MAO		stopzetten-niet-via-formulier	B-WMO
16905	MAO	PGB	stopzetten	C-02
16905	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16903	MAO		stopzetten-niet-via-formulier	B-WMO
16903	MAO	PGB	stopzetten	C-02
16903	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16906	MAO		stopzetten-niet-via-formulier	B-WMO
16906	MAO	PGB	stopzetten	C-02
16906	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
15801	BSW		stopzetten-niet-via-formulier	B-WMO
15801	BSW	PGB	stopzetten	C-02
15801	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15804	BSW		stopzetten-niet-via-formulier	B-WMO
15804	BSW	PGB	stopzetten	C-02
15804	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15803	BSW		stopzetten-niet-via-formulier	B-WMO
15803	BSW	PGB	stopzetten	C-02
15803	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15802	BSW		stopzetten-niet-via-formulier	B-WMO
15802	BSW	PGB	stopzetten	C-02
15802	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15901	BSW	PGB	stopzetten	C-02
15901	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15901	BSW		stopzetten-niet-via-formulier	B-WMO
010	AUT	PGB	stopzetten	D-02
010	AUT	ZIN	stopzetten	D-01
010	AUT
11H31	ORO	PGB	stopzetten	D-02
11H31	ORO	ZIN	stopzetten	D-01
11H31	ORO
16930	MAO		stopzetten-niet-via-formulier	B-WMO
16930	MAO	PGB	stopzetten	C-02
16930	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
15903	BSW		stopzetten-niet-via-formulier	B-WMO
15903	BSW	PGB	stopzetten	C-02
15903	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15904	BSW		stopzetten-niet-via-formulier	B-WMO
15904	BSW	PGB	stopzetten	C-02
15904	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15909	BSW		stopzetten-niet-via-formulier	B-WMO
15909	BSW	PGB	stopzetten	C-02
15909	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15913	BSW		stopzetten-niet-via-formulier	B-WMO
15913	BSW	PGB	stopzetten	C-02
15913	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15905	BSW		stopzetten-niet-via-formulier	B-WMO
15905	BSW	PGB	stopzetten	C-02
15905	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15907	BSW		stopzetten-niet-via-formulier	B-WMO
15907	BSW	PGB	stopzetten	C-02
15907	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15908	BSW		stopzetten-niet-via-formulier	B-WMO
15908	BSW	PGB	stopzetten	C-02
15908	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15906	BSW		stopzetten-niet-via-formulier	B-WMO
15906	BSW	PGB	stopzetten	C-02
15906	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
15914	BSW		stopzetten-niet-via-formulier	B-WMO
15914	BSW	PGB	stopzetten	C-02
15914	BSW	ZIN	stopzetten-niet-via-formulier	B-WMO
07A02	DBS	PGB	stopzetten	C-02
07A02	DBS	ZIN	stopzetten-niet-via-formulier	B-WMO
07A02	DBS		stopzetten-niet-via-formulier	B-WMO
07A08	DBS	PGB	stopzetten	C-02
07A08	DBS	ZIN	stopzetten-niet-via-formulier	B-WMO
07A08	DBS		stopzetten-niet-via-formulier	B-WMO
07A09	DBS	PGB	stopzetten	C-02
07A09	DBS	ZIN	stopzetten-niet-via-formulier	B-WMO
07A09	DBS		stopzetten-niet-via-formulier	B-WMO
07A10	DBS	ZIN	stopzetten-niet-via-formulier	B-WMO
07A10	DBS	PGB	stopzetten	C-02
07A10	DBS		stopzetten-niet-via-formulier	B-WMO
07774	DBA	PGB	stopzetten	C-02
07774	DBA	ZIN	stopzetten-niet-via-formulier	B-WMO
07774	DBA		stopzetten-niet-via-formulier	B-WMO
07773	DBA	PGB	stopzetten	C-02
07773	DBA	ZIN	stopzetten-niet-via-formulier	B-WMO
07773	DBA		stopzetten-niet-via-formulier	B-WMO
07771	DBA	PGB	stopzetten	C-02
07771	DBA	ZIN	stopzetten-niet-via-formulier	B-WMO
07771	DBA		stopzetten-niet-via-formulier	B-WMO
07772	DBA	PGB	stopzetten	C-02
07772	DBA	ZIN	stopzetten-niet-via-formulier	B-WMO
07772	DBA		stopzetten-niet-via-formulier	B-WMO
07775	DBA	PGB	stopzetten	C-02
07775	DBA	ZIN	stopzetten-niet-via-formulier	B-WMO
07775	DBA		stopzetten-niet-via-formulier	B-WMO
07764	DBH	PGB	stopzetten	C-02
07764	DBH	ZIN	stopzetten-niet-via-formulier	B-WMO
07764	DBH		stopzetten-niet-via-formulier	B-WMO
07763	DBH	PGB	stopzetten	C-02
07763	DBH	ZIN	stopzetten-niet-via-formulier	B-WMO
07763	DBH		stopzetten-niet-via-formulier	B-WMO
07761	DBH	PGB	stopzetten	C-02
07761	DBH	ZIN	stopzetten-niet-via-formulier	B-WMO
07761	DBH		stopzetten-niet-via-formulier	B-WMO
07762	DBH	PGB	stopzetten	C-02
07762	DBH	ZIN	stopzetten-niet-via-formulier	B-WMO
07762	DBH		stopzetten-niet-via-formulier	B-WMO
07765	DBH	PGB	stopzetten	C-02
07765	DBH	ZIN	stopzetten-niet-via-formulier	B-WMO
07765	DBH		stopzetten-niet-via-formulier	B-WMO
13W18	WRA2	PGB	stopzetten	D-04
13W18	WRA2	ZIN	stopzetten	D-03
13W18	WRA2
13W48	WRA2	PGB	stopzetten	D-04
13W48	WRA2	ZIN	stopzetten	D-03
13W48	WRA2
01217	DT	PGB	stopzetten	C-02
01217	DT	ZIN	stopzetten-niet-via-formulier	B-WMO
01217	DT		stopzetten-niet-via-formulier	B-WMO
13H12	RWD	PGB	stopzetten	D-02
13H12	RWD	ZIN	stopzetten	D-01
13H12	RWD
13H17	RWD	PGB	stopzetten	D-02
13H17	RWD	ZIN	stopzetten	D-01
13H17	RWD
13W79	WRA3	PGB	stopzetten	D-04
13W79	WRA3	ZIN	stopzetten	D-03
13W79	WRA3
13H13	RWD	PGB	stopzetten	D-02
13H13	RWD	ZIN	stopzetten	D-01
13H13	RWD
13H14	RWD	PGB	stopzetten	D-02
13H14	RWD	ZIN	stopzetten	D-01
13H14	RWD
13W70	WRA3	PGB	stopzetten	D-04
13W70	WRA3	ZIN	stopzetten	D-03
13W70	WRA3
13W28	WRA2	PGB	stopzetten	D-04
13W28	WRA2	ZIN	stopzetten	D-03
13W28	WRA2
13W21	WRA2	PGB	stopzetten	D-04
13W21	WRA2	ZIN	stopzetten	D-03
13W21	WRA2
12H46	FIE	PGB	stopzetten	D-02
12H46	FIE	ZIN	stopzetten	D-01
12H46	FIE
12H24	FIE	PGB	stopzetten	D-02
12H24	FIE	ZIN	stopzetten	D-01
12H24	FIE
12H25	FIE	PGB	stopzetten	D-02
12H25	FIE	ZIN	stopzetten	D-01
12H25	FIE
12H26	FIE	PGB	stopzetten	D-02
12H26	FIE	ZIN	stopzetten	D-01
12H26	FIE
12H13	FIE	PGB	stopzetten	D-02
12H13	FIE	ZIN	stopzetten	D-01
12H13	FIE
720	AOV		stopzetten	E-01
720	AOV	PGB	stopzetten	E-01
720	AOV	ZIN	stopzetten	E-01
11H21	ROL	PGB	stopzetten	D-02
11H21	ROL	ZIN	stopzetten	D-01
11H21	ROL
11H36	ROL	PGB	stopzetten	D-02
11H36	ROL	ZIN	stopzetten	D-01
11H36	ROL
11H40	ROL	PGB	stopzetten	D-02
11H40	ROL	ZIN	stopzetten	D-01
11H40	ROL
11H12	ROL	PGB	stopzetten	D-02
11H12	ROL	ZIN	stopzetten	D-01
11H12	ROL
11H11	ROL	PGB	stopzetten	D-02
11H11	ROL	ZIN	stopzetten	D-01
11H11	ROL
11H22	ROL	PGB	stopzetten	D-02
11H22	ROL	ZIN	stopzetten	D-01
11H22	ROL
13W30	WRA2	PGB	stopzetten	D-04
13W30	WRA2	ZIN	stopzetten	D-03
13W30	WRA2
13W47	WRA2	PGB	stopzetten	D-04
13W47	WRA2	ZIN	stopzetten	D-03
13W47	WRA2
12H21	OVE	PGB	stopzetten	D-02
12H21	OVE	ZIN	stopzetten	D-01
12H21	OVE
12H22	OVE	PGB	stopzetten	D-02
12H22	OVE	ZIN	stopzetten	D-01
12H22	OVE
12H27	OVE	PGB	stopzetten	D-02
12H27	OVE	ZIN	stopzetten	D-01
12H27	OVE
12664	MVV		stopzetten	D-06
12664	MVV	PGB	stopzetten	D-06
12664	MVV	ZIN	stopzetten	D-06
12665	MVV		stopzetten	D-06
12665	MVV	PGB	stopzetten	D-06
12665	MVV	ZIN	stopzetten	D-06
12661	MVV		stopzetten	D-06
12661	MVV	PGB	stopzetten	D-06
12661	MVV	ZIN	stopzetten	D-06
12662	MVV		stopzetten	D-06
12662	MVV	PGB	stopzetten	D-06
12662	MVV	ZIN	stopzetten	D-06
12663	MVV		stopzetten	D-06
12663	MVV	PGB	stopzetten	D-06
12663	MVV	ZIN	stopzetten	D-06
12666	MVV		stopzetten	D-06
12666	MVV	PGB	stopzetten	D-06
12666	MVV	ZIN	stopzetten	D-06
05669	MVW
05669	MVW	PGB
05669	MVW	ZIN
12691	MVV		stopzetten	D-06
12691	MVV	PGB	stopzetten	D-06
12691	MVV	ZIN	stopzetten	D-06
12667	MVV		stopzetten	D-06
12667	MVV	PGB	stopzetten	D-06
12667	MVV	ZIN	stopzetten	D-06
12670	MVV		stopzetten	D-06
12670	MVV	PGB	stopzetten	D-06
12670	MVV	ZIN	stopzetten	D-06
12671	MVV		stopzetten	D-06
12671	MVV	PGB	stopzetten	D-06
12671	MVV	ZIN	stopzetten	D-06
13W16	WRA1	PGB	stopzetten	D-04
13W16	WRA1	ZIN	stopzetten	D-05
13W16	WRA1		stopzetten	D-05
12120	GBW	PGB	stopzetten	D-02
12120	GBW	ZIN	stopzetten	D-01
12120	GBW
12655	OVE	PGB	stopzetten	D-02
12655	OVE	ZIN	stopzetten	D-01
12655	OVE
13W29	WRA2	PGB	stopzetten	D-04
13W29	WRA2	ZIN	stopzetten	D-03
13W29	WRA2
11H30	ROL	PGB	stopzetten	D-02
11H30	ROL	ZIN	stopzetten	D-01
11H30	ROL
13W20	WRA2	PGB	stopzetten	D-04
13W20	WRA2	ZIN	stopzetten	D-03
13W20	WRA2
01A01	WMH	PGB	stopzetten	C-01
01A01	WMH	ZIN	stopzetten-niet-via-formulier	B-WMO
01A01	WMH		stopzetten-niet-via-formulier	B-WMO
01214	WMH	PGB	stopzetten	C-01
01214	WMH	ZIN	stopzetten-niet-via-formulier	B-WMO
01214	WMH		stopzetten-niet-via-formulier	B-WMO
01012	WMH	PGB	stopzetten	C-01
01012	WMH	ZIN	stopzetten-niet-via-formulier	B-WMO
01012	WMH		stopzetten-niet-via-formulier	B-WMO
01213	WMH		stopzetten-niet-via-formulier	B-WMO
01213	WMH	PGB	stopzetten	C-01
01213	WMH	ZIN	stopzetten-niet-via-formulier	B-WMO
13W51	WRA3	PGB	stopzetten	D-04
13W51	WRA3	ZIN	stopzetten	D-03
13W51	WRA3
740	AOV		stopzetten	E-01
740	AOV	PGB	stopzetten	E-01
740	AOV	ZIN	stopzetten	E-01
11H32	ROL	PGB	stopzetten	D-02
11H32	ROL	ZIN	stopzetten	D-01
11H32	ROL
LLVEV	LLV		stopzetten	A-LLV
LLVEV	LLV		stopzetten-tijdelijk	A-LLV
LLVEV	LLV	PGB	stopzetten	A-LLV
LLVEV	LLV	PGB	stopzetten-tijdelijk	A-LLV
LLVEV	LLV	ZIN	stopzetten	A-LLV
LLVEV	LLV	ZIN	stopzetten-tijdelijk	A-LLV
LLVFV	LLV		stopzetten	A-LLV
LLVFV	LLV		stopzetten-tijdelijk	A-LLV
LLVFV	LLV	PGB	stopzetten	A-LLV
LLVFV	LLV	PGB	stopzetten-tijdelijk	A-LLV
LLVFV	LLV	ZIN	stopzetten	A-LLV
LLVFV	LLV	ZIN	stopzetten-tijdelijk	A-LLV
LLVAV	LLV		stopzetten	A-LLV
LLVAV	LLV		stopzetten-tijdelijk	A-LLV
LLVAV	LLV	PGB	stopzetten	A-LLV
LLVAV	LLV	PGB	stopzetten-tijdelijk	A-LLV
LLVAV	LLV	ZIN	stopzetten	A-LLV
LLVAV	LLV	ZIN	stopzetten-tijdelijk	A-LLV
LLVAVG	LLV		stopzetten	A-LLV
LLVAVG	LLV		stopzetten-tijdelijk	A-LLV
LLVAVG	LLV	PGB	stopzetten	A-LLV
LLVAVG	LLV	PGB	stopzetten-tijdelijk	A-LLV
LLVAVG	LLV	ZIN	stopzetten	A-LLV
LLVAVG	LLV	ZIN	stopzetten-tijdelijk	A-LLV
LLVOVA	LLV		stopzetten	A-LLV
LLVOVA	LLV		stopzetten-tijdelijk	A-LLV
LLVOVA	LLV	PGB	stopzetten	A-LLV
LLVOVA	LLV	PGB	stopzetten-tijdelijk	A-LLV
LLVOVA	LLV	ZIN	stopzetten	A-LLV
LLVOVA	LLV	ZIN	stopzetten-tijdelijk	A-LLV
LLVOVV	LLV		stopzetten	A-LLV
LLVOVV	LLV		stopzetten-tijdelijk	A-LLV
LLVOVV	LLV	PGB	stopzetten	A-LLV
LLVOVV	LLV	PGB	stopzetten-tijdelijk	A-LLV
LLVOVV	LLV	ZIN	stopzetten	A-LLV
LLVOVV	LLV	ZIN	stopzetten-tijdelijk	A-LLV
04A01	LGO	PGB	stopzetten	C-02
04A01	LGO	ZIN	stopzetten-niet-via-formulier	B-WMO
04A01	LGO		stopzetten-niet-via-formulier	B-WMO
04A00	KVB		stopzetten-niet-via-formulier	B-WMO
04A00	KVB	PGB	stopzetten	C-02
04A00	KVB	ZIN	stopzetten-niet-via-formulier	B-WMO
12H47	FIE	PGB	stopzetten	D-02
12H47	FIE	ZIN	stopzetten	D-01
12H47	FIE
16950	MAO		stopzetten-niet-via-formulier	B-WMO
16950	MAO	PGB	stopzetten	C-02
16950	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16951	MAO		stopzetten-niet-via-formulier	B-WMO
16951	MAO	PGB	stopzetten	C-02
16951	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16952	MAO		stopzetten-niet-via-formulier	B-WMO
16952	MAO	PGB	stopzetten	C-02
16952	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16953	MAO		stopzetten-niet-via-formulier	B-WMO
16953	MAO	PGB	stopzetten	C-02
16953	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16954	MAO		stopzetten-niet-via-formulier	B-WMO
16954	MAO	PGB	stopzetten	C-02
16954	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16970	MAO		stopzetten-niet-via-formulier	B-WMO
16970	MAO	PGB	stopzetten	C-02
16970	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16971	MAO		stopzetten-niet-via-formulier	B-WMO
16971	MAO	PGB	stopzetten	C-02
16971	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16972	MAO		stopzetten-niet-via-formulier	B-WMO
16972	MAO	PGB	stopzetten	C-02
16972	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
16973	MAO		stopzetten-niet-via-formulier	B-WMO
16973	MAO	PGB	stopzetten	C-02
16973	MAO	ZIN	stopzetten-niet-via-formulier	B-WMO
13W19	WRA2	PGB	stopzetten	D-04
13W19	WRA2	ZIN	stopzetten	D-03
13W19	WRA2
13W84	WRA3	PGB	stopzetten	D-04
13W84	WRA3	ZIN	stopzetten	D-03
13W84	WRA3
13W43	WRA4	PGB	stopzetten	D-08
13W43	WRA4	ZIN	stopzetten	D-08
13W43	WRA4		stopzetten	D-08
13W96	WRA5	PGB	stopzetten	D-04
13W96	WRA5	ZIN	stopzetten	D-03
13W96	WRA5
13W31	WRA2	PGB	stopzetten	D-04
13W31	WRA2	ZIN	stopzetten	D-03
13W31	WRA2
13W14	WRA1	PGB	stopzetten	D-04
13W14	WRA1	ZIN	stopzetten	D-05
13W14	WRA1		stopzetten	D-05
13W91	WRA5	PGB	stopzetten	D-04
13W91	WRA5	ZIN	stopzetten	D-03
13W91	WRA5
13W90	WRA5	PGB	stopzetten	D-04
13W90	WRA5	ZIN	stopzetten	D-03
13W90	WRA5
13W75	WRA3	PGB	stopzetten	D-04
13W75	WRA3	ZIN	stopzetten	D-03
13W75	WRA3
13W77	WRA3	PGB	stopzetten	D-04
13W77	WRA3	ZIN	stopzetten	D-03
13W77	WRA3
13W41	WRA4	PGB	stopzetten	D-08
13W41	WRA4	ZIN	stopzetten	D-08
13W41	WRA4		stopzetten	D-08
13W40	WRA4	PGB	stopzetten	D-08
13W40	WRA4	ZIN	stopzetten	D-08
13W40	WRA4		stopzetten	D-08
13W42	WRA4	PGB	stopzetten	D-08
13W42	WRA4	ZIN	stopzetten	D-08
13W42	WRA4		stopzetten	D-08
13H03	RWT	PGB	stopzetten	D-02
13H03	RWT	ZIN	stopzetten	D-01
13H03	RWT
13W92	WRA5	PGB	stopzetten	D-04
13W92	WRA5	ZIN	stopzetten	D-03
13W92	WRA5
13W56	WRA5	PGB	stopzetten	D-04
13W56	WRA5	ZIN	stopzetten	D-03
13W56	WRA5
031	PER	PGB	stopzetten	C-02
031	PER	ZIN	stopzetten-niet-via-formulier	D-01
031	PER
11H07	ROL	PGB	stopzetten	D-02
11H07	ROL	ZIN	stopzetten	D-01
11H07	ROL
11H01	ROL	PGB	stopzetten	D-02
11H01	ROL	ZIN	stopzetten	D-01
11H01	ROL
11H06	ROL	PGB	stopzetten	D-02
11H06	ROL	ZIN	stopzetten	D-01
11H06	ROL
11H08	ROL	PGB	stopzetten	D-02
11H08	ROL	ZIN	stopzetten	D-01
11H08	ROL
11H02	ROL	PGB	stopzetten	D-02
11H02	ROL	ZIN	stopzetten	D-01
11H02	ROL
11H04	ROL	PGB	stopzetten	D-02
11H04	ROL	ZIN	stopzetten	D-01
11H04	ROL
11H99	ORO	PGB	stopzetten	D-02
11H99	ORO	ZIN	stopzetten	D-01
11H99	ORO
11H98	ORO	PGB	stopzetten	D-02
11H98	ORO	ZIN	stopzetten	D-01
11H98	ORO
08708	VVD	PGB	stopzetten	C-03
08708	VVD	PGB	stopzetten-tijdelijk	C-03
08708	VVD	ZIN	stopzetten	C-03
08708	VVD
08707	VVD	PGB	stopzetten	C-03
08707	VVD	PGB	stopzetten-tijdelijk	C-03
08707	VVD	ZIN	stopzetten	C-03
08707	VVD
08705	VVD	PGB	stopzetten	C-03
08705	VVD	PGB	stopzetten-tijdelijk	C-03
08705	VVD	ZIN	stopzetten	C-03
08705	VVD
08706	VVD	PGB	stopzetten	C-03
08706	VVD	PGB	stopzetten-tijdelijk	C-03
08706	VVD	ZIN	stopzetten	C-03
08706	VVD
12H02	SCO	PGB	stopzetten	D-02
12H02	SCO	ZIN	stopzetten	D-01
12H02	SCO		stopzetten	D-02
12H01	SCO	PGB	stopzetten	D-02
12H01	SCO	ZIN	stopzetten	D-01
12H01	SCO		stopzetten	D-02
02L15	AO5	ZIN	stopzetten-niet-via-formulier	B-WMO
02L15	AO5	PGB	stopzetten	C-02
02L15	AO5		stopzetten-niet-via-formulier	B-WMO
13H07	RWT	PGB	stopzetten	D-02
13H07	RWT	ZIN	stopzetten	D-01
13H07	RWT		stopzetten	D-02
13W22	WRA2	PGB	stopzetten	D-04
13W22	WRA2	ZIN	stopzetten	D-03
13W22	WRA2
13W81	WRA3	PGB	stopzetten	D-04
13W81	WRA3	ZIN	stopzetten	D-03
13W81	WRA3
13H00	RWT	PGB	stopzetten	D-02
13H00	RWT	ZIN	stopzetten	D-01
13H00	RWT
13W93	WRA5	PGB	stopzetten	D-04
13W93	WRA5	ZIN	stopzetten	D-03
13W93	WRA5
Z75	WRA	PGB	stopzetten	D-04
Z75	WRA	ZIN	stopzetten	D-03
Z75	WRA
13W11	WRA1	PGB	stopzetten	D-04
13W11	WRA1	ZIN	stopzetten	D-05
13W11	WRA1		stopzetten	D-05
13W12	WRA1	PGB	stopzetten	D-04
13W12	WRA1	ZIN	stopzetten	D-05
13W12	WRA1		stopzetten	D-05
13W10	WRA1	PGB	stopzetten	D-04
13W10	WRA1	ZIN	stopzetten	D-05
13W10	WRA1		stopzetten	D-05
13W25	WRA2	PGB	stopzetten	D-04
13W25	WRA2	ZIN	stopzetten	D-03
13W25	WRA2
13W80	WRA3	PGB	stopzetten	D-04
13W80	WRA3	ZIN	stopzetten	D-03
13W80	WRA3
13H01	RWT	PGB	stopzetten	D-02
13H01	RWT	ZIN	stopzetten	D-01
13H01	RWT
13H02	RWT	PGB	stopzetten	D-02
13H02	RWT	ZIN	stopzetten	D-01
13H02	RWT
08703	VVD	PGB	stopzetten	C-03
08703	VVD	PGB	stopzetten-tijdelijk	C-03
08703	VVD	ZIN	stopzetten	C-03
08703	VVD
08702	VVD	PGB	stopzetten	C-03
08702	VVD	PGB	stopzetten-tijdelijk	C-03
08702	VVD	ZIN	stopzetten	C-03
08702	VVD
08700	VVD	PGB	stopzetten	C-03
08700	VVD	PGB	stopzetten-tijdelijk	C-03
08700	VVD	ZIN	stopzetten	C-03
08700	VVD
08701	VVD	PGB	stopzetten	C-03
08701	VVD	PGB	stopzetten-tijdelijk	C-03
08701	VVD	ZIN	stopzetten	C-03
08701	VVD
12H99	OVE	PGB	stopzetten	D-02
12H99	OVE	ZIN	stopzetten	D-01
12H99	OVE
12H98	OVE	PGB	stopzetten	D-02
12H98	OVE	ZIN	stopzetten	D-01
12H98	OVE
12604	VVK		stopzetten	D-06
12604	VVK	PGB	stopzetten	D-06
12604	VVK	ZIN	stopzetten	D-06
12605	VVK		stopzetten	D-06
12605	VVK	PGB	stopzetten	D-06
12605	VVK	ZIN	stopzetten	D-06
12600	VVK		stopzetten	D-06
12600	VVK	PGB	stopzetten	D-06
12600	VVK	ZIN	stopzetten	D-06
12601	VVK		stopzetten	D-06
12601	VVK	PGB	stopzetten	D-06
12601	VVK	ZIN	stopzetten	D-06
12603	VVK		stopzetten	D-06
12603	VVK	PGB	stopzetten	D-06
12603	VVK	ZIN	stopzetten	D-06
12602	VVK		stopzetten	D-06
12602	VVK	PGB	stopzetten	D-06
12602	VVK	ZIN	stopzetten	D-06
13W78	WRA3	PGB	stopzetten	D-04
13W78	WRA3	ZIN	stopzetten	D-03
13W78	WRA3
13W76	WRA3	PGB	stopzetten	D-04
13W76	WRA3	ZIN	stopzetten	D-03
13W76	WRA3
13H99	RWD	PGB	stopzetten	D-02
13H99	RWD	ZIN	stopzetten	D-01
13H99	RWD
13H98	RWD	PGB	stopzetten	D-02
13H98	RWD	ZIN	stopzetten	D-01
13H98	RWD
WRA	WRA	PGB	stopzetten	D-04
WRA	WRA	ZIN	stopzetten	D-03
WRA	WRA
711	AOV	ZIN	stopzetten	E-01
711	AOV	PGB	stopzetten	E-01
711	AOV		stopzetten	E-01
712	AOV	ZIN	stopzetten	E-01
712	AOV	PGB	stopzetten	E-01
712	AOV		stopzetten	E-01
713	AOV	ZIN	stopzetten	E-01
713	AOV	PGB	stopzetten	E-01
713	AOV		stopzetten	E-01
13W71	WRA3	PGB	stopzetten	D-04
13W71	WRA3	ZIN	stopzetten	D-03
13W71	WRA3
13H16	RWD	PGB	stopzetten	D-02
13H16	RWD	ZIN	stopzetten	D-01
13H16	RWD
710	AOV		stopzetten	E-01
710	AOV	PGB	stopzetten	E-01
710	AOV	ZIN	stopzetten	E-01
730	AOV		stopzetten	E-01
730	AOV	PGB	stopzetten	E-01
730	AOV	ZIN	stopzetten	E-01
`.trim();

export const jzdVoorzieningActiesConfig = (() => {
  try {
    return parseVoorzieningenCsv(jzdVoorzieningenActiesCsvData);
  } catch (error) {
    logger.error(error, 'Failed to parse JZD voorzieningen acties CSV.');
    return [];
  }
})();
