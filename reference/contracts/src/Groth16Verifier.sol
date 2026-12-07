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

contract Groth16Verifier {
    // Scalar field size
    uint256 constant r    = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    // Base field size
    uint256 constant q   = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification Key data
    uint256 constant alphax  = 21386259549386859607881468264285865141270616267897572714272256752008559442955;
    uint256 constant alphay  = 17373878614164794984758199126083877042406069192787714166822252008795979071759;
    uint256 constant betax1  = 12135623250544630100344031252672106814639115023004139833877479869001476611820;
    uint256 constant betax2  = 7893089625431850245619311885462702927430344958820873565103096457196395019066;
    uint256 constant betay1  = 1384059254077045030133214217550590751970751015463633362469588858313453883531;
    uint256 constant betay2  = 16211033362234420055502879773555909869300235181765503814362201257271551369778;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 17641233401766085909366017971995869345202720827193386644869435358578518314667;
    uint256 constant deltax2 = 16249402463394237271702534898362321295003543683297909453547097940004979055555;
    uint256 constant deltay1 = 1615285677451411014923212988781230162430043615324883504157685936175356501179;
    uint256 constant deltay2 = 19876717769976072036033880305197046445223591656012922255724410502336689617060;

    
    uint256 constant IC0x = 19002874107975374184932926823313225192549466599184803495886711204649294984157;
    uint256 constant IC0y = 16713591598165099566573871697593026033021890269942050503760881807242054358596;
    
    uint256 constant IC1x = 18250983034311413322774082435605574033921546474856813366502905761280513118628;
    uint256 constant IC1y = 20411878596728686889091080045839651801047745008385118758288260049865234129102;
    
    uint256 constant IC2x = 12962777121399971728262932601824192125744249141204938608938953614648769311551;
    uint256 constant IC2y = 1507395816935872559082602637329751605745030010476673067603967488248919499193;
    
    uint256 constant IC3x = 11934839777651713635062594008101786414218435075592026311323176870465429645251;
    uint256 constant IC3y = 20597400048134519512493578610349087965529412114500942767749210274959681008474;
    
    uint256 constant IC4x = 19247857685817676778184172529193097361279703644451596705764006877910030014184;
    uint256 constant IC4y = 9778672881532835084227044769938427886599735868422888096896211452600562365704;
    
    uint256 constant IC5x = 8696638480210760568843371341299761961252244490489947091586019962642199626623;
    uint256 constant IC5y = 5641254034587078529340763414948899856613109379975053541444374414506473125555;
    
    uint256 constant IC6x = 12906636558776521818730226919355030185135695813959981445286469939316824642965;
    uint256 constant IC6y = 1446390190607363109536676158976858195192430002806757137892168353523916436273;
    
    uint256 constant IC7x = 20206589717053261583213302788358581301066408475135868530522466416816554074734;
    uint256 constant IC7y = 10660571811685441734325689360663784671924100090354348566484654230807498007734;
    
    uint256 constant IC8x = 6189333987559853131452727386422648786802067250565982112353010766775389338587;
    uint256 constant IC8y = 6393841050160168696870192359700259140264584064167865532777091769034665786495;
    
    uint256 constant IC9x = 7721390949086281053794691596588592769114654138661720050861291008688306823644;
    uint256 constant IC9y = 19802747996693918183217094550450628612101606961456997341134031867199758744054;
    
    uint256 constant IC10x = 9941677996923557790060155976454980847507302920330357484419155718541399271619;
    uint256 constant IC10y = 4875090509485140950732023495038358357002672497263558075835309285969751471809;
    
    uint256 constant IC11x = 1977117362413981932799781609105915998747661305433942842029422060519071957479;
    uint256 constant IC11y = 3203313732654122127582002502134428099997319754535474694239799152921588186765;
    
    uint256 constant IC12x = 18614882139660555549803911214361940425752443733339726671264196964330690518600;
    uint256 constant IC12y = 18598665550473708106794196865925423400472507021657961509817549205822915833692;
    
    uint256 constant IC13x = 18122371689699075122071674180731625729556645595202345084047677384221669390594;
    uint256 constant IC13y = 15895461827218808466490165978499925302845787004286483889668894347040098813887;
    
    uint256 constant IC14x = 10898902154442550826279736203293209689354857984568454551213105909389674261151;
    uint256 constant IC14y = 16295258309429764428456064029032131939219575422179909268748184606926841613000;
    
    uint256 constant IC15x = 7524508886307515144787310346768244744678671750459355531210256005087755131912;
    uint256 constant IC15y = 13640900031581651688484216156452744106349237015736546434161610835653216858700;
    
    uint256 constant IC16x = 15743288785118574442305495900671410613037214811708696340151798654396119206480;
    uint256 constant IC16y = 19953522669661489689716861113368859768026060282674054836391275176864172898259;
    
    uint256 constant IC17x = 19097542313845691996698165922061345332323810410046279803324831194983515176847;
    uint256 constant IC17y = 6610173508123470577259766145734505537797458091679365822784286000648512896654;
    
    uint256 constant IC18x = 16788813537856993607722604982162404317287765432691506321369468992960331055705;
    uint256 constant IC18y = 19647218434292844244073621837552918599741300687764295127815045353504182140655;
    
    uint256 constant IC19x = 10343161651532182020308335534683311237183505788931288258264209736386552950846;
    uint256 constant IC19y = 8249561660536834131449055648823358832603033119881260815264160604518993886846;
    
    uint256 constant IC20x = 17208623646734590827843156969296627156875915056790194909605656158989101088467;
    uint256 constant IC20y = 7464829512283849358253376819424588689515515607698791911938213900386265353700;
    
    uint256 constant IC21x = 12107085114059386425139968289178968716798536290516260187340186521742546570341;
    uint256 constant IC21y = 6913302665902488788802813798930106096236635033265824486226446688321190102871;
    
    uint256 constant IC22x = 6275746418630465556713279158736594695230136860184933832000833403626927174308;
    uint256 constant IC22y = 7547362001155124117458685152338378103432171152550909559253500195169090861317;
    
    uint256 constant IC23x = 7378427941835649719691759905074485366813935040280349008113135719197227173688;
    uint256 constant IC23y = 2756505065536651020050125142055235227514331110159959177109476507263723323900;
    
    uint256 constant IC24x = 16097059268352486826125631803409103778173807726418252144120092049786999240511;
    uint256 constant IC24y = 18703498876251457917896585933769488932923691718261616693623057664649716144188;
    
    uint256 constant IC25x = 3897473885934147481545230440855216431808469147678270168954954669472052764523;
    uint256 constant IC25y = 3591542557408795861385683038150316104412791263526198485050237819642984970923;
    
    uint256 constant IC26x = 21289089996639420497008403057004535278031315750057502534934584805958563608489;
    uint256 constant IC26y = 2709099429591514947459707038443890952102646326432676514575102330519295137199;
    
    uint256 constant IC27x = 11253482292897145173135397567856895429283800088606563624895081247647760548526;
    uint256 constant IC27y = 3411799296227100813512097212601578482280934693073062318182125943578094370086;
    
    uint256 constant IC28x = 3262315747257734358576047092767455976560871429254006196823774687076360613067;
    uint256 constant IC28y = 19610322607032476170592851160614665932093359252369515032437159544591949568569;
    
    uint256 constant IC29x = 4613908989693224964010211220817331263824045933643732023295814248578591008453;
    uint256 constant IC29y = 12962669367008309364171193401811990949876987761165379210441140293897258287622;
    
    uint256 constant IC30x = 7475835143218037411903971103784144279085095838566432395861283707706525487224;
    uint256 constant IC30y = 8232915155706413083928137297377199515250781230323528534474389157871439862587;
    
    uint256 constant IC31x = 1391058337571893837049730408510527797545905702730527581074406939038973801824;
    uint256 constant IC31y = 15017581337763386305533495689528043371836637928344121767932556552536340239190;
    
    uint256 constant IC32x = 1689928307476680218658749728052950964853083960838895195511327767589205572164;
    uint256 constant IC32y = 19388713261094656534266175879564647193703029947346007808742445979724951543451;
    
    uint256 constant IC33x = 8336937866215461675835699426050159836441160494691755202820390902207453089015;
    uint256 constant IC33y = 10820609843910431041778892317301624290875034840922461970194952113351337666394;
    
    uint256 constant IC34x = 3948147044957289880005190047309413124776307784810496738029401755961055218876;
    uint256 constant IC34y = 18837496025319733843985870014881605425579686943018666509671199716859415191883;
    
    uint256 constant IC35x = 6672410123885651532181600805207037844739473271513041981407902619918254893288;
    uint256 constant IC35y = 12692420090541393783782931311185201634190509214430050415732684071024343189439;
    
    uint256 constant IC36x = 21886490213996857871612329095272270996234090477971722158525567882567647358957;
    uint256 constant IC36y = 17071878646239314280584430013920084618293812908800916093127513483475064020449;
    
    uint256 constant IC37x = 15965066626541070950851987726741205527805247477259414338096806794446583988191;
    uint256 constant IC37y = 1273015359314797927072412033786484871794097574685630168434260527093324311644;
    
    uint256 constant IC38x = 7339838958493119476791961713892285341267656981372850794419051003478577920995;
    uint256 constant IC38y = 17891574136562019798716960916165991649968987511643472297256113869566610623844;
    
    uint256 constant IC39x = 38725402476363298192765374004972764154764608328917781473212669669755629872;
    uint256 constant IC39y = 8592025058688820035886004109793543602370501895484308436912486718822606015442;
    
    uint256 constant IC40x = 11662350006013043839669107517595349952314670475193725083609593160335494635093;
    uint256 constant IC40y = 15102059563193067056444399228838324008814223542309366622454827400005787627403;
    
    uint256 constant IC41x = 2092439766819647509287613556187419324252735608062838445500922510734146495911;
    uint256 constant IC41y = 947068618262613116017522255057475690447919130619612604343470513653269159832;
    
    uint256 constant IC42x = 15680077761023939168835049803188861291476867138042015970311275074773762161244;
    uint256 constant IC42y = 3654072583009057742665043296303565873413708392780779849104915599057802529121;
    
    uint256 constant IC43x = 3465449228601268119247505800877825229568246154028588045513236543699644228095;
    uint256 constant IC43y = 418958886182060565494613064616543976251922884882319073091256167703936922396;
    
 
    // Memory data
    uint16 constant pVk = 0;
    uint16 constant pPairing = 128;

    uint16 constant pLastMem = 896;

    function verifyProof(uint[2] calldata _pA, uint[2][2] calldata _pB, uint[2] calldata _pC, uint[43] calldata _pubSignals) public view returns (bool) {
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
                
                g1_mulAccC(_pVk, IC30x, IC30y, calldataload(add(pubSignals, 928)))
                
                g1_mulAccC(_pVk, IC31x, IC31y, calldataload(add(pubSignals, 960)))
                
                g1_mulAccC(_pVk, IC32x, IC32y, calldataload(add(pubSignals, 992)))
                
                g1_mulAccC(_pVk, IC33x, IC33y, calldataload(add(pubSignals, 1024)))
                
                g1_mulAccC(_pVk, IC34x, IC34y, calldataload(add(pubSignals, 1056)))
                
                g1_mulAccC(_pVk, IC35x, IC35y, calldataload(add(pubSignals, 1088)))
                
                g1_mulAccC(_pVk, IC36x, IC36y, calldataload(add(pubSignals, 1120)))
                
                g1_mulAccC(_pVk, IC37x, IC37y, calldataload(add(pubSignals, 1152)))
                
                g1_mulAccC(_pVk, IC38x, IC38y, calldataload(add(pubSignals, 1184)))
                
                g1_mulAccC(_pVk, IC39x, IC39y, calldataload(add(pubSignals, 1216)))
                
                g1_mulAccC(_pVk, IC40x, IC40y, calldataload(add(pubSignals, 1248)))
                
                g1_mulAccC(_pVk, IC41x, IC41y, calldataload(add(pubSignals, 1280)))
                
                g1_mulAccC(_pVk, IC42x, IC42y, calldataload(add(pubSignals, 1312)))
                
                g1_mulAccC(_pVk, IC43x, IC43y, calldataload(add(pubSignals, 1344)))
                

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
            
            checkField(calldataload(add(_pubSignals, 928)))
            
            checkField(calldataload(add(_pubSignals, 960)))
            
            checkField(calldataload(add(_pubSignals, 992)))
            
            checkField(calldataload(add(_pubSignals, 1024)))
            
            checkField(calldataload(add(_pubSignals, 1056)))
            
            checkField(calldataload(add(_pubSignals, 1088)))
            
            checkField(calldataload(add(_pubSignals, 1120)))
            
            checkField(calldataload(add(_pubSignals, 1152)))
            
            checkField(calldataload(add(_pubSignals, 1184)))
            
            checkField(calldataload(add(_pubSignals, 1216)))
            
            checkField(calldataload(add(_pubSignals, 1248)))
            
            checkField(calldataload(add(_pubSignals, 1280)))
            
            checkField(calldataload(add(_pubSignals, 1312)))
            
            checkField(calldataload(add(_pubSignals, 1344)))
            

            // Validate all evaluations
            let isValid := checkPairing(_pA, _pB, _pC, _pubSignals, pMem)

            mstore(0, isValid)
             return(0, 0x20)
         }
     }
 }
