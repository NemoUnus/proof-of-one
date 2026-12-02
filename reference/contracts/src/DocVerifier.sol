// SPDX-License-Identifier: GPL-3.0
/*
    Copyright 2021 0KIMS association.

    This file is generated with [snarkJS](https://github.com/iden3/snarkjs).

    snarkJS is a free software: you can redistribute it and/or modify it
    under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    snarkJS is distributed in the hope that it will be useful, but WITHOUT
    ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
    or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public
    License for more details.

    You should have received a copy of the GNU General Public License
    along with snarkJS. If not, see <https://www.gnu.org/licenses/>.
*/

pragma solidity >=0.7.0 <0.9.0;

contract DocVerifier {
    // Scalar field size
    uint256 constant r    = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    // Base field size
    uint256 constant q   = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification Key data
    uint256 constant alphax  = 5695647891058145426960992256924239258977162663247491423090033033549927848147;
    uint256 constant alphay  = 12733265912285760475369614862274621513389353530522689426312383006520304007458;
    uint256 constant betax1  = 17188853177100231683318768507376651386297005843729275101947347654738824529982;
    uint256 constant betax2  = 16046772795261360631872770483206825907800984977136063169057074951177603730360;
    uint256 constant betay1  = 12292672574052723815432127860729230633063172427493062034153727604500388164809;
    uint256 constant betay2  = 2598678333051668525174856434856193461287086780911027270199639036205042539859;
    uint256 constant gammax1 = 11628222563324298181230674495008344240186186826325519137593610615358287529212;
    uint256 constant gammax2 = 6831243439432830324813084301481941947356974712036823415176253777732738556231;
    uint256 constant gammay1 = 17925384280287611628018084016142832400779395652863340582106143584039524919439;
    uint256 constant gammay2 = 18846298836546160555052373845605078349585884040720348961824903102337542184854;
    uint256 constant deltax1 = 3628883038028850944881513950572053331780075276182269323324470636960766857522;
    uint256 constant deltax2 = 18369593787142627228396437495565997248027757595014760737103508814658377944098;
    uint256 constant deltay1 = 7177405643285582574332637269969080867215958208610218360308679444926037813928;
    uint256 constant deltay2 = 13560294035408069076432193212197627500290128495326813965045145908416813321341;

    
    uint256 constant IC0x = 12705693732999124927412016730546044671117765018321971837382591010423231618991;
    uint256 constant IC0y = 10307112932879967602247642220329947539283224691618330482711078241746714400586;
    
    uint256 constant IC1x = 15970077326873698661807346777571339476937463402034187883941406482841158996047;
    uint256 constant IC1y = 19678705387686172014424403639502108360583957320382747970915981507971088814565;
    
    uint256 constant IC2x = 7274582408188814135209998989822525443060166650446623429599536531347461061763;
    uint256 constant IC2y = 14188489940303019689726967780448890483313192859289474164041258657073716549188;
    
    uint256 constant IC3x = 842383238390450764410629958392106418717368927751062189289477579122962640306;
    uint256 constant IC3y = 17227143163368629504397450347683863110978291191519748916947505988099629474152;
    
    uint256 constant IC4x = 6973773161022044903965329530721318274797041776621288750788545262333085231628;
    uint256 constant IC4y = 5087831508137346909621752075362546062919953537169379836145844130059106645902;
    
    uint256 constant IC5x = 7720140664765811439849743523781151983795174381985861405389213878543193012870;
    uint256 constant IC5y = 10143871641229228353222943804824739516765383026450000177038631051396098078626;
    
    uint256 constant IC6x = 11067547632874652166410838757307209547882699759092184925156303815691355297387;
    uint256 constant IC6y = 1062294852376007854845018751201569974710691002197686163088254847382420898006;
    
    uint256 constant IC7x = 19027067654977528826778286559501373110024092726109477737370601561162285522693;
    uint256 constant IC7y = 1265685124724283043292018562755734392372777392953500557643006975994473657667;
    
    uint256 constant IC8x = 4906824991262364842805146246410035359513714525362270665632753073306031273917;
    uint256 constant IC8y = 11870710514174226116751121729475469432441121957699265442362986604021692184017;
    
    uint256 constant IC9x = 16762469648713725006079776461454096902794268119474307837478961271926444767017;
    uint256 constant IC9y = 16950209377338444514360357530086380903946666295009389486598126257777560629895;
    
    uint256 constant IC10x = 18712011181268427614031292078124331867543858315676324279054325283763702574847;
    uint256 constant IC10y = 14818230146073169871602700761658214367809275551606458422691364117346977928900;
    
    uint256 constant IC11x = 870342213756544088126693922382492785380691717530331848297703517244500110607;
    uint256 constant IC11y = 6819095951205816615894317578584516570488824329877683229282386393323552916543;
    
    uint256 constant IC12x = 8305346108965043075180257876087615803030856706766534713854359502840055707168;
    uint256 constant IC12y = 15964188707098923028968483198777825509093471645621576342534566226707883703431;
    
    uint256 constant IC13x = 21345970989347366717414814613030924989035665162820130785330268708300767464927;
    uint256 constant IC13y = 21595909296348910499415570381912519919379446274855628251397344512893497974618;
    
    uint256 constant IC14x = 9740768979413928151777611062645201833183364377413405514804799807571461924701;
    uint256 constant IC14y = 21620110904770577334945909075287593488690790671473902241526205014019446154602;
    
    uint256 constant IC15x = 8947775494898075129004989221056865762874400743117777092100651954783305055445;
    uint256 constant IC15y = 15678178502361553821239058566298531693646314203647171803236628006564910632339;
    
    uint256 constant IC16x = 7447168491669765777272737225598772215951937145699465099864642188244623801877;
    uint256 constant IC16y = 5221782800484910681492793030413350286886516989270998201368202724007614013975;
    
    uint256 constant IC17x = 8883166680485756723289563394227802617869004032120811082665148398498043552716;
    uint256 constant IC17y = 6156937388403151632706247103553129931983590845744849630124122878853078059800;
    
    uint256 constant IC18x = 10332673369139449771248583213928077740664666001584626978692520648219970972846;
    uint256 constant IC18y = 8240624248703020890511846210976360078860989168710381764264519163817532107291;
    
    uint256 constant IC19x = 1267213869230221062887112017717793023379564165837871299953815251290192582083;
    uint256 constant IC19y = 20485889685595050518418427616599617269238218041149102789576950274929870346975;
    
    uint256 constant IC20x = 19933563173615303683788172933110091256473861173993838288330901290238765439135;
    uint256 constant IC20y = 20096911302730904301439902063249476075527951928322106604921151499279369043025;
    
    uint256 constant IC21x = 18222111383977282189698261901298459583128542027114827038416675988155566416530;
    uint256 constant IC21y = 9350989405852290406760985644387853621334429688587167744170807775604463359030;
    
    uint256 constant IC22x = 11712586841589966677713162361303666324037886653093313894254473588874932376038;
    uint256 constant IC22y = 18253052514081036727535228369521958620358248168810537679320179689472720583252;
    
    uint256 constant IC23x = 18819934873612976966955002164869815146355505259462754743056859110324181022290;
    uint256 constant IC23y = 5537431264471173167888127815345877638001563738191995249897126035964106075613;
    
    uint256 constant IC24x = 20204725954076015122118926896185073350928518014869629839991116979791326054585;
    uint256 constant IC24y = 609444985465122048336909722266223077974316569250354740544595324592516631721;
    
    uint256 constant IC25x = 3428688051030025704126487695321444411643920722264927299556680622634673049038;
    uint256 constant IC25y = 4723818099842675084039780072895809667544871245592778689290331470670507515214;
    
    uint256 constant IC26x = 1654843276442126450473855445822194304585900689131352060854449870685614235507;
    uint256 constant IC26y = 10562869753101748629266832918326045997244869890034606374875080078445965492099;
    
    uint256 constant IC27x = 15134082555429298467378193352253733121369239197630423801638900718067574872362;
    uint256 constant IC27y = 10816540145830682085671766651038247399204088315607643587958617560190815566524;
    
    uint256 constant IC28x = 11791771613181286019849775021526575784714566855864585258807810935052828685382;
    uint256 constant IC28y = 2259659859831142270904356342438523298107030388854662875810566546215039217606;
    
    uint256 constant IC29x = 6562882538412599194092781623823763036539113291207608291107263883093960552788;
    uint256 constant IC29y = 16716103093786999651195548773989266970977580168080088062940802201600522692421;
    
 
    // Memory data
    uint16 constant pVk = 0;
    uint16 constant pPairing = 128;

    uint16 constant pLastMem = 896;

    function verifyProof(uint[2] calldata _pA, uint[2][2] calldata _pB, uint[2] calldata _pC, uint[29] calldata _pubSignals) public view returns (bool) {
        assembly {
            function checkField(v) {
                if iszero(lt(v, r)) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }
            
            // G1 function to multiply a G1 value(x,y) to value in an address
            function g1_mulAccC(pR, x, y, s) {
                let success
                let mIn := mload(0x40)
                mstore(mIn, x)
                mstore(add(mIn, 32), y)
                mstore(add(mIn, 64), s)

                success := staticcall(sub(gas(), 2000), 7, mIn, 96, mIn, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }

                mstore(add(mIn, 64), mload(pR))
                mstore(add(mIn, 96), mload(add(pR, 32)))

                success := staticcall(sub(gas(), 2000), 6, mIn, 128, pR, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }

            function checkPairing(pA, pB, pC, pubSignals, pMem) -> isOk {
                let _pPairing := add(pMem, pPairing)
                let _pVk := add(pMem, pVk)

                mstore(_pVk, IC0x)
                mstore(add(_pVk, 32), IC0y)

                // Compute the linear combination vk_x
                
                g1_mulAccC(_pVk, IC1x, IC1y, calldataload(add(pubSignals, 0)))
                
                g1_mulAccC(_pVk, IC2x, IC2y, calldataload(add(pubSignals, 32)))
                
                g1_mulAccC(_pVk, IC3x, IC3y, calldataload(add(pubSignals, 64)))
                
                g1_mulAccC(_pVk, IC4x, IC4y, calldataload(add(pubSignals, 96)))
                
                g1_mulAccC(_pVk, IC5x, IC5y, calldataload(add(pubSignals, 128)))
                
                g1_mulAccC(_pVk, IC6x, IC6y, calldataload(add(pubSignals, 160)))
                
                g1_mulAccC(_pVk, IC7x, IC7y, calldataload(add(pubSignals, 192)))
                
                g1_mulAccC(_pVk, IC8x, IC8y, calldataload(add(pubSignals, 224)))
                
                g1_mulAccC(_pVk, IC9x, IC9y, calldataload(add(pubSignals, 256)))
                
                g1_mulAccC(_pVk, IC10x, IC10y, calldataload(add(pubSignals, 288)))
                
                g1_mulAccC(_pVk, IC11x, IC11y, calldataload(add(pubSignals, 320)))
                
                g1_mulAccC(_pVk, IC12x, IC12y, calldataload(add(pubSignals, 352)))
                
                g1_mulAccC(_pVk, IC13x, IC13y, calldataload(add(pubSignals, 384)))
                
                g1_mulAccC(_pVk, IC14x, IC14y, calldataload(add(pubSignals, 416)))
                
                g1_mulAccC(_pVk, IC15x, IC15y, calldataload(add(pubSignals, 448)))
                
                g1_mulAccC(_pVk, IC16x, IC16y, calldataload(add(pubSignals, 480)))
                
                g1_mulAccC(_pVk, IC17x, IC17y, calldataload(add(pubSignals, 512)))
                
                g1_mulAccC(_pVk, IC18x, IC18y, calldataload(add(pubSignals, 544)))
                
                g1_mulAccC(_pVk, IC19x, IC19y, calldataload(add(pubSignals, 576)))
                
                g1_mulAccC(_pVk, IC20x, IC20y, calldataload(add(pubSignals, 608)))
                
                g1_mulAccC(_pVk, IC21x, IC21y, calldataload(add(pubSignals, 640)))
                
                g1_mulAccC(_pVk, IC22x, IC22y, calldataload(add(pubSignals, 672)))
                
                g1_mulAccC(_pVk, IC23x, IC23y, calldataload(add(pubSignals, 704)))
                
                g1_mulAccC(_pVk, IC24x, IC24y, calldataload(add(pubSignals, 736)))
                
                g1_mulAccC(_pVk, IC25x, IC25y, calldataload(add(pubSignals, 768)))
                
                g1_mulAccC(_pVk, IC26x, IC26y, calldataload(add(pubSignals, 800)))
                
                g1_mulAccC(_pVk, IC27x, IC27y, calldataload(add(pubSignals, 832)))
                
                g1_mulAccC(_pVk, IC28x, IC28y, calldataload(add(pubSignals, 864)))
                
                g1_mulAccC(_pVk, IC29x, IC29y, calldataload(add(pubSignals, 896)))
                

                // -A
                mstore(_pPairing, calldataload(pA))
                mstore(add(_pPairing, 32), mod(sub(q, calldataload(add(pA, 32))), q))

                // B
                mstore(add(_pPairing, 64), calldataload(pB))
                mstore(add(_pPairing, 96), calldataload(add(pB, 32)))
                mstore(add(_pPairing, 128), calldataload(add(pB, 64)))
                mstore(add(_pPairing, 160), calldataload(add(pB, 96)))

                // alpha1
                mstore(add(_pPairing, 192), alphax)
                mstore(add(_pPairing, 224), alphay)

                // beta2
                mstore(add(_pPairing, 256), betax1)
                mstore(add(_pPairing, 288), betax2)
                mstore(add(_pPairing, 320), betay1)
                mstore(add(_pPairing, 352), betay2)

                // vk_x
                mstore(add(_pPairing, 384), mload(add(pMem, pVk)))
                mstore(add(_pPairing, 416), mload(add(pMem, add(pVk, 32))))


                // gamma2
                mstore(add(_pPairing, 448), gammax1)
                mstore(add(_pPairing, 480), gammax2)
                mstore(add(_pPairing, 512), gammay1)
                mstore(add(_pPairing, 544), gammay2)

                // C
                mstore(add(_pPairing, 576), calldataload(pC))
                mstore(add(_pPairing, 608), calldataload(add(pC, 32)))

                // delta2
                mstore(add(_pPairing, 640), deltax1)
                mstore(add(_pPairing, 672), deltax2)
                mstore(add(_pPairing, 704), deltay1)
                mstore(add(_pPairing, 736), deltay2)


                let success := staticcall(sub(gas(), 2000), 8, _pPairing, 768, _pPairing, 0x20)

                isOk := and(success, mload(_pPairing))
            }

            let pMem := mload(0x40)
            mstore(0x40, add(pMem, pLastMem))

            // Validate that all evaluations ∈ F
            
            checkField(calldataload(add(_pubSignals, 0)))
            
            checkField(calldataload(add(_pubSignals, 32)))
            
            checkField(calldataload(add(_pubSignals, 64)))
            
            checkField(calldataload(add(_pubSignals, 96)))
            
            checkField(calldataload(add(_pubSignals, 128)))
            
            checkField(calldataload(add(_pubSignals, 160)))
            
            checkField(calldataload(add(_pubSignals, 192)))
            
            checkField(calldataload(add(_pubSignals, 224)))
            
            checkField(calldataload(add(_pubSignals, 256)))
            
            checkField(calldataload(add(_pubSignals, 288)))
            
            checkField(calldataload(add(_pubSignals, 320)))
            
            checkField(calldataload(add(_pubSignals, 352)))
            
            checkField(calldataload(add(_pubSignals, 384)))
            
            checkField(calldataload(add(_pubSignals, 416)))
            
            checkField(calldataload(add(_pubSignals, 448)))
            
            checkField(calldataload(add(_pubSignals, 480)))
            
            checkField(calldataload(add(_pubSignals, 512)))
            
            checkField(calldataload(add(_pubSignals, 544)))
            
            checkField(calldataload(add(_pubSignals, 576)))
            
            checkField(calldataload(add(_pubSignals, 608)))
            
            checkField(calldataload(add(_pubSignals, 640)))
            
            checkField(calldataload(add(_pubSignals, 672)))
            
            checkField(calldataload(add(_pubSignals, 704)))
            
            checkField(calldataload(add(_pubSignals, 736)))
            
            checkField(calldataload(add(_pubSignals, 768)))
            
            checkField(calldataload(add(_pubSignals, 800)))
            
            checkField(calldataload(add(_pubSignals, 832)))
            
            checkField(calldataload(add(_pubSignals, 864)))
            
            checkField(calldataload(add(_pubSignals, 896)))
            

            // Validate all evaluations
            let isValid := checkPairing(_pA, _pB, _pC, _pubSignals, pMem)

            mstore(0, isValid)
             return(0, 0x20)
         }
     }
 }
